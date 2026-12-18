import json
import os
import joblib
import numpy as np
from django.conf import settings
from django.contrib import messages
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.decorators import login_required
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.http import HttpResponse, HttpResponseForbidden
from django.shortcuts import get_object_or_404, redirect, render
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from tensorflow import keras

from .ml_pipeline import (
    CAREER_CATEGORIES,
    FEATURE_SKILLS,
    compute_tfidf_job_match,
    extract_pdf_text,
)
from .models import (
    CareerPrediction,
    CustomUser,
    ExtractedSkill,
    JobDescription,
    LearningRoadmap,
    RecruiterProfile,
    Resume,
    ResumeAnalysis,
    ShortlistedCandidate,
    SkillGap,
    UserProfile,
)
from .resume_extractor import analyze_parsed_resume, parse_resume_text

SAVED_DIR = os.path.join(settings.BASE_DIR, "saved_models")


def _load_saved_models():
    dt_path = os.path.join(SAVED_DIR, "decision_tree.joblib")
    ann_path = os.path.join(SAVED_DIR, "career_ann.keras")
    metrics_path = os.path.join(SAVED_DIR, "evaluation_metrics.json")
    if not (os.path.exists(dt_path) and os.path.exists(ann_path)):
        return None, None, None
    dt = joblib.load(dt_path)
    ann = keras.models.load_model(ann_path, compile=False)
    metrics = {}
    if os.path.exists(metrics_path):
        with open(metrics_path, "r", encoding="utf-8") as f:
            metrics = json.load(f)
    return dt, ann, metrics


def _predict_career(parsed: dict) -> dict:
    dt, ann, metrics = _load_saved_models()
    skill_lower = {s.lower() for s in parsed["technical_skills"]}
    vec = np.zeros((1, len(FEATURE_SKILLS) + 2), dtype=np.float32)
    active = []
    for idx, skill in enumerate(FEATURE_SKILLS):
        if skill.lower() in skill_lower:
            vec[0, idx] = 1.0
            active.append(skill)
    vec[0, -2] = min(1.0, len(parsed["projects"]) / 4.0)
    vec[0, -1] = 0.85 if parsed["education"] else 0.4

    if dt is None or ann is None:
        return {
            "predicted_role": "Run python train_models.py first",
            "confidence": 0.0,
            "top_three": [],
            "supporting_skills": active[:5],
            "dt_prediction": "Model not trained yet",
            "ann_prediction": "Model not trained yet",
            "metrics": {},
        }

    probs = ann.predict(vec, verbose=0)[0]
    ranked_idx = np.argsort(probs)[::-1]
    top_three = [
        {"role": CAREER_CATEGORIES[i], "probability": round(float(probs[i]) * 100.0, 1)}
        for i in ranked_idx[:3]
    ]
    dt_idx = int(dt.predict(vec)[0])
    dt_probs = dt.predict_proba(vec)[0]
    return {
        "predicted_role": top_three[0]["role"],
        "confidence": top_three[0]["probability"],
        "top_three": top_three,
        "supporting_skills": active[:6],
        "dt_prediction": f"{CAREER_CATEGORIES[dt_idx]} ({round(float(dt_probs[dt_idx]) * 100, 1)}%)",
        "ann_prediction": f"{top_three[0]['role']} ({top_three[0]['probability']}%)",
        "metrics": metrics,
    }


def register_view(request):
    if request.method == "POST":
        username = request.POST.get("username", "").strip()
        email = request.POST.get("email", "").strip().lower()
        full_name = request.POST.get("full_name", "").strip()
        role = "recruiter" if request.POST.get("role") == "recruiter" else "candidate"
        password = request.POST.get("password", "")

        if CustomUser.objects.filter(email=email).exists() or CustomUser.objects.filter(username=username).exists():
            messages.error(request, "Username or email already exists.")
            return render(request, "analyzer/register.html")

        try:
            validate_password(password)
        except ValidationError as exc:
            for err in exc.messages:
                messages.error(request, err)
            return render(request, "analyzer/register.html")

        user = CustomUser.objects.create_user(
            username=username, email=email, password=password, first_name=full_name, role=role
        )
        if role == "recruiter":
            RecruiterProfile.objects.create(user=user, company_name=request.POST.get("company_name", ""))
        else:
            UserProfile.objects.create(user=user)
        login(request, user)
        return redirect("dashboard")

    return render(request, "analyzer/register.html")


def login_view(request):
    if request.method == "POST":
        username = request.POST.get("username", "").strip()
        password = request.POST.get("password", "")
        user = authenticate(request, username=username, password=password)
        if user is not None:
            login(request, user)
            return redirect("dashboard")
        messages.error(request, "Invalid username or password.")
    return render(request, "analyzer/login.html")


def logout_view(request):
    logout(request)
    return redirect("login")


@login_required
def dashboard_view(request):
    if request.user.role == "recruiter":
        return redirect("recruiter_dashboard")

    resumes = Resume.objects.filter(user=request.user).order_by("-uploaded_at")
    latest = resumes.first()
    latest_analysis = latest.analyses.order_by("-analyzed_at").first() if latest else None
    latest_pred = latest.predictions.order_by("-created_at").first() if latest else None
    jobs = JobDescription.objects.all()

    matches = []
    if latest:
        sims = compute_tfidf_job_match(
            latest.extracted_text,
            [f"{j.title} {j.description} {' '.join(j.required_technical_skills)}" for j in jobs],
        )
        for job, sim in zip(jobs, sims):
            matches.append({"job": job, "score": sim})
        matches.sort(key=lambda x: x["score"], reverse=True)

    return render(request, "analyzer/dashboard.html", {
        "resumes_count": resumes.count(),
        "latest_resume": latest,
        "latest_analysis": latest_analysis,
        "latest_pred": latest_pred,
        "top_matches": matches[:5],
        "matching_count": sum(1 for m in matches if m["score"] >= 35),
    })


@login_required
def upload_resume_view(request):
    if request.method == "POST" and request.FILES.get("resume_file"):
        f = request.FILES["resume_file"]
        if not f.name.lower().endswith(".pdf"):
            messages.error(request, "Only PDF files (.pdf) are supported.")
            return redirect("upload_resume")
        if f.size == 0 or f.size > 5 * 1024 * 1024:
            messages.error(request, "PDF must be non-empty and under 5 MB.")
            return redirect("upload_resume")

        raw_bytes = f.read()
        if not raw_bytes.startswith(b"%PDF-"):
            messages.error(request, "Invalid PDF file header.")
            return redirect("upload_resume")

        try:
            text = extract_pdf_text(raw_bytes)
        except Exception as exc:
            messages.error(request, str(exc))
            return redirect("upload_resume")

        parsed = parse_resume_text(text)
        f.seek(0)
        resume = Resume.objects.create(
            user=request.user,
            file=f,
            filename=f.name,
            file_size=f.size,
            extracted_text=parsed["extracted_text"],
            word_count=parsed["word_count"],
            candidate_name=parsed["candidate_name"],
            email=parsed["email"],
            phone=parsed["phone"],
            education_json=parsed["education"],
            projects_json=parsed["projects"],
            certifications_json=parsed["certifications"],
            experience_json=parsed["experience"],
        )

        for s in parsed["technical_skills"]:
            ExtractedSkill.objects.create(resume=resume, skill_name=s, skill_type="technical", confidence=0.9)
        for s in parsed["soft_skills"]:
            ExtractedSkill.objects.create(resume=resume, skill_name=s, skill_type="soft", confidence=0.85)

        analysis_data = analyze_parsed_resume(parsed)
        ResumeAnalysis.objects.create(resume=resume, user=request.user, **analysis_data)

        pred = _predict_career(parsed)
        CareerPrediction.objects.create(
            resume=resume,
            user=request.user,
            predicted_role=pred["predicted_role"],
            confidence=pred["confidence"],
            top_three=pred["top_three"],
            supporting_skills=pred["supporting_skills"],
            dt_prediction=pred["dt_prediction"],
            ann_prediction=pred["ann_prediction"],
        )
        return redirect("resume_analysis", resume_id=resume.id)

    resumes = Resume.objects.filter(user=request.user).order_by("-uploaded_at")
    return render(request, "analyzer/upload.html", {"resumes": resumes})


@login_required
def delete_resume_view(request, resume_id):
    resume = get_object_or_404(Resume, id=resume_id, user=request.user)
    if request.method == "POST":
        resume.delete()
    return redirect("upload_resume")


@login_required
def resume_analysis_view(request, resume_id=None):
    resumes = Resume.objects.filter(user=request.user).order_by("-uploaded_at")
    resume = get_object_or_404(Resume, id=resume_id, user=request.user) if resume_id else resumes.first()
    analysis = resume.analyses.order_by("-analyzed_at").first() if resume else None
    skills = resume.extracted_skills.all() if resume else []
    return render(request, "analyzer/analysis.html", {
        "resumes": resumes,
        "resume": resume,
        "analysis": analysis,
        "tech_skills": [s.skill_name for s in skills if s.skill_type == "technical"],
        "soft_skills": [s.skill_name for s in skills if s.skill_type == "soft"],
    })


@login_required
def job_matching_view(request):
    resumes = Resume.objects.filter(user=request.user).order_by("-uploaded_at")
    jobs = JobDescription.objects.all()
    resume_id = request.GET.get("resume_id")
    job_id = request.GET.get("job_id")
    resume = get_object_or_404(Resume, id=resume_id, user=request.user) if resume_id else resumes.first()
    selected_job = get_object_or_404(JobDescription, id=job_id) if job_id else jobs.first()

    comparisons = []
    if resume and jobs.exists():
        cand_skills = {s.skill_name.lower() for s in resume.extracted_skills.all()}
        sims = compute_tfidf_job_match(
            resume.extracted_text,
            [f"{j.title} {j.description} {' '.join(j.required_technical_skills)}" for j in jobs],
        )
        for j, sim in zip(jobs, sims):
            matched = [s for s in j.required_technical_skills + j.required_soft_skills if s.lower() in cand_skills]
            missing_tech = [s for s in j.required_technical_skills if s.lower() not in cand_skills]
            missing_soft = [s for s in j.required_soft_skills if s.lower() not in cand_skills]
            total = max(1, len(j.required_technical_skills) + len(j.required_soft_skills))
            cov = round((len(matched) / total) * 100)
            compat = round(sim * 0.45 + cov * 0.55)
            comparisons.append({
                "job": j, "tfidf": sim, "coverage": cov, "compatibility": compat,
                "matched": matched, "missing_tech": missing_tech, "missing_soft": missing_soft,
            })
        comparisons.sort(key=lambda c: c["compatibility"], reverse=True)

    return render(request, "analyzer/matching.html", {
        "resumes": resumes,
        "resume": resume,
        "jobs": jobs,
        "selected_job": selected_job,
        "comparisons": comparisons,
    })


@login_required
def career_recommendations_view(request):
    resumes = Resume.objects.filter(user=request.user).order_by("-uploaded_at")
    resume = resumes.first()
    pred = resume.predictions.order_by("-created_at").first() if resume else None
    _, _, metrics = _load_saved_models()
    return render(request, "analyzer/career.html", {
        "resume": resume,
        "prediction": pred,
        "metrics": metrics,
    })


@login_required
def skill_gap_view(request):
    resumes = Resume.objects.filter(user=request.user).order_by("-uploaded_at")
    jobs = JobDescription.objects.all()
    resume = resumes.first()
    job_id = request.GET.get("job_id")
    job = get_object_or_404(JobDescription, id=job_id) if job_id else jobs.first()

    gap = None
    if resume and job:
        cand_skills = {s.skill_name.lower() for s in resume.extracted_skills.all()}
        matched = [s for s in job.required_technical_skills + job.required_soft_skills if s.lower() in cand_skills]
        missing_tech = [s for s in job.required_technical_skills if s.lower() not in cand_skills]
        missing_soft = [s for s in job.required_soft_skills if s.lower() not in cand_skills]
        total = max(1, len(job.required_technical_skills) + len(job.required_soft_skills))
        coverage = round((len(matched) / total) * 100)
        gap = {
            "matched": matched, "missing_tech": missing_tech, "missing_soft": missing_soft,
            "coverage": coverage, "priority": missing_tech[:4],
        }
        SkillGap.objects.create(
            resume=resume, user=request.user, job=job, matched_skills=matched,
            missing_technical=missing_tech, missing_soft=missing_soft,
            coverage_pct=coverage, compatibility_pct=coverage, priority_skills=missing_tech[:4],
        )

    return render(request, "analyzer/skill_gap.html", {
        "resume": resume, "jobs": jobs, "selected_job": job, "gap": gap,
    })


@login_required
def learning_roadmap_view(request):
    jobs = JobDescription.objects.all()
    target_role = request.GET.get("role") or (jobs.first().title if jobs.exists() else "Python Developer")
    resume = Resume.objects.filter(user=request.user).order_by("-uploaded_at").first()
    job = JobDescription.objects.filter(title=target_role).first() or jobs.first()
    cand_skills = {s.skill_name.lower() for s in resume.extracted_skills.all()} if resume else set()
    missing = [s for s in (job.required_technical_skills if job else ["Python", "SQL", "Git"]) if s.lower() not in cand_skills]

    stages = [
        {"stage": 1, "title": "Core Foundations", "items": missing[:2] or ["Language Fundamentals", "OOP"]},
        {"stage": 2, "title": "Frameworks & APIs", "items": missing[2:4] or ["Django / React", "REST APIs"]},
        {"stage": 3, "title": "Databases & Tooling", "items": missing[4:6] or ["SQL", "Git & GitHub"]},
        {"stage": 4, "title": "Practical Projects & Interview Prep", "items": [f"Capstone {target_role} App", "Technical Interview Practice"]},
    ]
    LearningRoadmap.objects.update_or_create(
        user=request.user, target_role=target_role,
        defaults={"resume": resume, "stages": stages},
    )
    return render(request, "analyzer/roadmap.html", {"jobs": jobs, "target_role": target_role, "stages": stages})


@login_required
def recruiter_dashboard_view(request):
    if request.user.role != "recruiter":
        return HttpResponseForbidden("Recruiter access required.")

    if request.method == "POST":
        if "add_job" in request.POST:
            JobDescription.objects.create(
                created_by=request.user,
                title=request.POST.get("title", ""),
                company=request.POST.get("company", "Partner Org"),
                category=request.POST.get("category", "Python Developer"),
                description=request.POST.get("description", ""),
                required_technical_skills=[s.strip() for s in request.POST.get("tech_skills", "").split(",") if s.strip()],
                required_soft_skills=[s.strip() for s in request.POST.get("soft_skills", "").split(",") if s.strip()],
                is_system_role=False,
            )
        elif "shortlist_resume_id" in request.POST:
            cand_resume = get_object_or_404(Resume, id=request.POST["shortlist_resume_id"])
            if not getattr(cand_resume.user, "candidate_profile", None) or not cand_resume.user.candidate_profile.share_with_recruiters:
                return HttpResponseForbidden("Candidate has not opted into recruiter sharing.")
            job = get_object_or_404(JobDescription, id=request.POST["job_id"])
            ShortlistedCandidate.objects.update_or_create(
                recruiter=request.user, resume=cand_resume, job=job,
                defaults={"candidate_user": cand_resume.user, "match_score": float(request.POST.get("match_score", 0))},
            )
        return redirect("recruiter_dashboard")

    jobs = JobDescription.objects.all()
    selected_job = jobs.first()
    skill_q = request.GET.get("skill", "").strip().lower()
    shared_profiles = UserProfile.objects.filter(share_with_recruiters=True).select_related("user")
    candidates = []
    for prof in shared_profiles:
        r = Resume.objects.filter(user=prof.user).order_by("-uploaded_at").first()
        if not r:
            continue
        skills = [s.skill_name for s in r.extracted_skills.all()]
        if skill_q and not any(skill_q in s.lower() for s in skills):
            continue
        score = 0.0
        if selected_job:
            score = compute_tfidf_job_match(r.extracted_text, [selected_job.description + " " + " ".join(selected_job.required_technical_skills)])[0]
        candidates.append({"user": prof.user, "resume": r, "skills": skills, "score": score})

    shortlist = ShortlistedCandidate.objects.filter(recruiter=request.user).select_related("candidate_user", "job", "resume")
    return render(request, "analyzer/recruiter.html", {
        "jobs": jobs, "selected_job": selected_job, "candidates": candidates, "shortlist": shortlist, "skill_q": skill_q,
    })


@login_required
def profile_view(request):
    if request.method == "POST" and request.user.role == "candidate":
        prof, _ = UserProfile.objects.get_or_create(user=request.user)
        prof.headline = request.POST.get("headline", "")
        prof.degree = request.POST.get("degree", "")
        prof.location = request.POST.get("location", "")
        prof.share_with_recruiters = request.POST.get("share_with_recruiters") == "on"
        prof.save()
        messages.success(request, "Profile updated.")
    return render(request, "analyzer/profile.html")


@login_required
def download_pdf_report_view(request, resume_id):
    resume = get_object_or_404(Resume, id=resume_id)
    if resume.user != request.user:
        if request.user.role != "recruiter" or not resume.user.candidate_profile.share_with_recruiters:
            return HttpResponseForbidden("Unauthorized report access.")

    analysis = resume.analyses.order_by("-analyzed_at").first()
    pred = resume.predictions.order_by("-created_at").first()

    response = HttpResponse(content_type="application/pdf")
    response["Content-Disposition"] = f'attachment; filename="CareerAI_Report_{resume.id}.pdf"'
    p = canvas.Canvas(response, pagesize=A4)
    y = 790
    p.setFont("Helvetica-Bold", 16)
    p.drawString(48, y, "CareerAI — Resume & Career Analysis Report")
    y -= 28
    p.setFont("Helvetica", 10)
    p.drawString(48, y, f"File: {resume.filename} | Candidate: {resume.candidate_name or 'Not provided'}")
    y -= 18
    p.drawString(48, y, f"Email: {resume.email or 'Not provided'} | Phone: {resume.phone or 'Not provided'}")
    if analysis:
        y -= 24
        p.setFont("Helvetica-Bold", 11)
        p.drawString(48, y, f"Quality Score: {analysis.quality_score}/100 (Not a hiring probability)")
    if pred:
        y -= 20
        p.drawString(48, y, f"Predicted Career (ANN): {pred.predicted_role} ({pred.confidence}%)")
    p.showPage()
    p.save()
    return response
