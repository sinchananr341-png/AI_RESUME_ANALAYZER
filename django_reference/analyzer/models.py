"""
CareerAI — Django ORM Models (MCA Academic Reference)
Defines CustomUser, UserProfile, RecruiterProfile, Resume, ExtractedSkill,
JobDescription, ResumeAnalysis, CareerPrediction, SkillGap, LearningRoadmap,
and ShortlistedCandidate.
"""
from django.contrib.auth.models import AbstractUser
from django.db import models


class CustomUser(AbstractUser):
    ROLE_CHOICES = (
        ("candidate", "Candidate"),
        ("recruiter", "Recruiter"),
    )
    email = models.EmailField(unique=True)
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default="candidate")


class UserProfile(models.Model):
    user = models.OneToOneField(CustomUser, on_delete=models.CASCADE, related_name="candidate_profile")
    phone = models.CharField(max_length=40, blank=True)
    headline = models.CharField(max_length=160, blank=True)
    location = models.CharField(max_length=100, blank=True)
    degree = models.CharField(max_length=120, blank=True)
    experience_years = models.FloatField(default=0.0)
    share_with_recruiters = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True)


class RecruiterProfile(models.Model):
    user = models.OneToOneField(CustomUser, on_delete=models.CASCADE, related_name="recruiter_profile")
    company_name = models.CharField(max_length=120, blank=True)
    designation = models.CharField(max_length=120, blank=True)
    industry = models.CharField(max_length=120, blank=True)
    website = models.URLField(blank=True)
    updated_at = models.DateTimeField(auto_now=True)


class Resume(models.Model):
    user = models.ForeignKey(CustomUser, on_delete=models.CASCADE, related_name="resumes")
    file = models.FileField(upload_to="resumes/%Y/%m/")
    filename = models.CharField(max_length=255)
    file_size = models.PositiveIntegerField()
    extracted_text = models.TextField()
    word_count = models.PositiveIntegerField(default=0)
    candidate_name = models.CharField(max_length=120, null=True, blank=True)
    email = models.EmailField(null=True, blank=True)
    phone = models.CharField(max_length=40, null=True, blank=True)
    education_json = models.JSONField(default=list)
    projects_json = models.JSONField(default=list)
    certifications_json = models.JSONField(default=list)
    experience_json = models.JSONField(default=list)
    uploaded_at = models.DateTimeField(auto_now_add=True)


class ExtractedSkill(models.Model):
    SKILL_TYPES = (("technical", "Technical"), ("soft", "Soft"))
    resume = models.ForeignKey(Resume, on_delete=models.CASCADE, related_name="extracted_skills")
    skill_name = models.CharField(max_length=80)
    skill_type = models.CharField(max_length=20, choices=SKILL_TYPES)
    confidence = models.FloatField(default=1.0)


class JobDescription(models.Model):
    created_by = models.ForeignKey(CustomUser, on_delete=models.SET_NULL, null=True, blank=True)
    title = models.CharField(max_length=120)
    company = models.CharField(max_length=120)
    category = models.CharField(max_length=80)
    experience_level = models.CharField(max_length=40, default="0-3 Years")
    description = models.TextField()
    required_technical_skills = models.JSONField(default=list)
    required_soft_skills = models.JSONField(default=list)
    is_system_role = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)


class ResumeAnalysis(models.Model):
    resume = models.ForeignKey(Resume, on_delete=models.CASCADE, related_name="analyses")
    user = models.ForeignKey(CustomUser, on_delete=models.CASCADE)
    quality_score = models.FloatField()
    completeness_score = models.FloatField()
    technical_score = models.FloatField()
    soft_skill_score = models.FloatField()
    project_score = models.FloatField()
    experience_score = models.FloatField()
    strengths = models.JSONField(default=list)
    missing_info = models.JSONField(default=list)
    suggestions = models.JSONField(default=list)
    keywords = models.JSONField(default=list)
    analyzed_at = models.DateTimeField(auto_now_add=True)


class CareerPrediction(models.Model):
    resume = models.ForeignKey(Resume, on_delete=models.CASCADE, related_name="predictions")
    user = models.ForeignKey(CustomUser, on_delete=models.CASCADE)
    predicted_role = models.CharField(max_length=80)
    confidence = models.FloatField()
    model_used = models.CharField(max_length=30, default="ANN")
    top_three = models.JSONField(default=list)
    supporting_skills = models.JSONField(default=list)
    dt_prediction = models.CharField(max_length=120)
    ann_prediction = models.CharField(max_length=120)
    created_at = models.DateTimeField(auto_now_add=True)


class SkillGap(models.Model):
    resume = models.ForeignKey(Resume, on_delete=models.CASCADE)
    user = models.ForeignKey(CustomUser, on_delete=models.CASCADE)
    job = models.ForeignKey(JobDescription, on_delete=models.CASCADE)
    matched_skills = models.JSONField(default=list)
    missing_technical = models.JSONField(default=list)
    missing_soft = models.JSONField(default=list)
    coverage_pct = models.FloatField()
    compatibility_pct = models.FloatField()
    priority_skills = models.JSONField(default=list)
    created_at = models.DateTimeField(auto_now_add=True)


class LearningRoadmap(models.Model):
    user = models.ForeignKey(CustomUser, on_delete=models.CASCADE)
    resume = models.ForeignKey(Resume, on_delete=models.SET_NULL, null=True, blank=True)
    target_role = models.CharField(max_length=120)
    stages = models.JSONField(default=list)
    completed_milestones = models.JSONField(default=list)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class ShortlistedCandidate(models.Model):
    STATUS_CHOICES = (
        ("shortlisted", "Shortlisted"),
        ("reviewed", "Reviewed"),
        ("interview", "Interview"),
    )
    recruiter = models.ForeignKey(CustomUser, on_delete=models.CASCADE, related_name="shortlists")
    candidate_user = models.ForeignKey(CustomUser, on_delete=models.CASCADE, related_name="shortlisted_entries")
    resume = models.ForeignKey(Resume, on_delete=models.CASCADE)
    job = models.ForeignKey(JobDescription, on_delete=models.CASCADE)
    match_score = models.FloatField()
    notes = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="shortlisted")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("recruiter", "resume", "job")
