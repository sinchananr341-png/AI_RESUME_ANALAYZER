"""
CareerAI — Resume Extraction & Quality Analysis Module (PyMuPDF + NLP)
Strictly avoids fabricating missing resume fields.
"""
import re
from collections import Counter

SKILL_TAXONOMY = [
    ("Python", ["python", "python3"], "technical"),
    ("JavaScript", ["javascript", "js", "es6"], "technical"),
    ("TypeScript", ["typescript", "ts"], "technical"),
    ("Java", ["java", "core java"], "technical"),
    ("SQL", ["sql", "t-sql", "pl/sql"], "technical"),
    ("HTML5", ["html", "html5"], "technical"),
    ("CSS3", ["css", "css3", "scss"], "technical"),
    ("React", ["react", "reactjs", "react.js"], "technical"),
    ("Node.js", ["node", "nodejs", "node.js"], "technical"),
    ("Django", ["django"], "technical"),
    ("Django REST Framework", ["django rest framework", "drf", "django rest"], "technical"),
    ("Flask", ["flask"], "technical"),
    ("FastAPI", ["fastapi"], "technical"),
    ("Spring Boot", ["spring boot", "spring"], "technical"),
    ("Hibernate", ["hibernate", "jpa"], "technical"),
    ("Bootstrap", ["bootstrap", "bootstrap 5"], "technical"),
    ("REST API", ["rest api", "restful", "rest apis"], "technical"),
    ("OOP", ["oop", "object oriented programming", "object-oriented programming"], "technical"),
    ("PostgreSQL", ["postgresql", "postgres"], "technical"),
    ("MySQL", ["mysql"], "technical"),
    ("SQLite", ["sqlite", "sqlite3"], "technical"),
    ("MongoDB", ["mongodb", "mongo"], "technical"),
    ("Machine Learning", ["machine learning", "ml"], "technical"),
    ("Deep Learning", ["deep learning", "neural networks", "ann"], "technical"),
    ("Scikit-learn", ["scikit-learn", "sklearn"], "technical"),
    ("TensorFlow", ["tensorflow", "tf"], "technical"),
    ("Keras", ["keras"], "technical"),
    ("NLP", ["nlp", "natural language processing", "spacy", "nltk", "tf-idf"], "technical"),
    ("Pandas", ["pandas"], "technical"),
    ("NumPy", ["numpy"], "technical"),
    ("Matplotlib", ["matplotlib", "seaborn"], "technical"),
    ("Power BI", ["power bi", "powerbi"], "technical"),
    ("Tableau", ["tableau"], "technical"),
    ("Excel", ["excel", "ms excel"], "technical"),
    ("Statistics", ["statistics", "statistical analysis"], "technical"),
    ("Data Visualization", ["data visualization", "chart.js", "plotly"], "technical"),
    ("Manual Testing", ["manual testing", "test cases", "uat"], "technical"),
    ("Selenium", ["selenium"], "technical"),
    ("Pytest", ["pytest", "unittest"], "technical"),
    ("JUnit", ["junit"], "technical"),
    ("API Testing", ["api testing", "integration testing"], "technical"),
    ("Postman", ["postman"], "technical"),
    ("Jira", ["jira"], "technical"),
    ("Git", ["git", "github", "gitlab"], "technical"),
    ("Docker", ["docker"], "technical"),
    ("Maven", ["maven", "gradle"], "technical"),
    ("Figma", ["figma"], "technical"),
    ("Wireframing", ["wireframing", "wireframes"], "technical"),
    ("Prototyping", ["prototyping", "adobe xd"], "technical"),
    ("User Research", ["user research", "ux research"], "technical"),
    ("Design Systems", ["design systems", "ui kit"], "technical"),
    ("Accessibility", ["accessibility", "wcag", "a11y"], "technical"),
    ("Typography", ["typography"], "technical"),
    ("Usability Testing", ["usability testing"], "technical"),
    ("Communication", ["communication", "presentation"], "soft"),
    ("Problem Solving", ["problem solving", "problem-solving"], "soft"),
    ("Teamwork", ["teamwork", "team player"], "soft"),
    ("Analytical Thinking", ["analytical thinking", "analytical skills"], "soft"),
    ("Time Management", ["time management", "prioritization"], "soft"),
    ("Attention to Detail", ["attention to detail", "detail-oriented"], "soft"),
    ("Collaboration", ["collaboration", "cross-functional"], "soft"),
    ("Creativity", ["creativity", "design thinking"], "soft"),
]

STOPWORDS = {
    "the", "and", "for", "with", "that", "this", "from", "are", "was", "were",
    "have", "has", "using", "used", "work", "experience", "resume", "skills",
    "projects", "education", "certifications", "summary", "email", "phone",
}


def _extract_section(lines: list[str], start_patterns: list[str], stop_patterns: list[str]) -> list[str]:
    captured = []
    active = False
    for line in lines:
        s = line.strip()
        if not s:
            continue
        if len(s) < 48 and any(re.match(p, s, re.I) for p in start_patterns):
            active = True
            continue
        if active and len(s) < 48 and any(re.match(p, s, re.I) for p in stop_patterns):
            break
        if active:
            captured.append(s)
    return captured


def parse_resume_text(text: str) -> dict:
    lines = [l.strip() for l in text.splitlines() if l.strip()]
    words = text.split()

    email_match = re.search(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}", text)
    phone_match = re.search(r"(?:\+?\d{1,3}[-.\s]?)?(?:\(?\d{3,5}\)?[-.\s]?)?\d{3,5}[-.\s]?\d{4,5}", text)
    phone = phone_match.group(0).strip() if phone_match and len(re.sub(r"\D", "", phone_match.group(0))) >= 10 else None

    candidate_name = None
    non_name = re.compile(r"^(resume|curriculum|vitae|profile|summary|contact|email|phone|skills|education|projects|experience)$", re.I)
    for line in lines[:5]:
        cleaned = re.sub(r"[|•·]", " ", line).strip()
        if 3 <= len(cleaned) <= 45 and "@" not in cleaned and not re.search(r"\d{4}", cleaned) and not non_name.match(cleaned):
            if re.match(r"^[A-Za-z][A-Za-z.\s'-]+$", cleaned) and 1 <= len(cleaned.split()) <= 4:
                candidate_name = cleaned
                break

    all_stops = [
        r"^(education|academic|qualifications?)\b",
        r"^(skills?|technical skills?|core competencies)\b",
        r"^(projects?|academic projects?)\b",
        r"^(experience|work experience|internship)\b",
        r"^(certifications?|certificates?)\b",
        r"^(summary|objective|profile)\b",
    ]

    education = _extract_section(lines, [all_stops[0]], all_stops[1:])[:6]
    projects = _extract_section(lines, [all_stops[2]], [all_stops[0], all_stops[1], all_stops[3], all_stops[4], all_stops[5]])[:8]
    experience = _extract_section(lines, [all_stops[3]], [all_stops[0], all_stops[1], all_stops[2], all_stops[4], all_stops[5]])[:8]
    certifications = _extract_section(lines, [all_stops[4]], [all_stops[0], all_stops[1], all_stops[2], all_stops[3], all_stops[5]])[:6]

    lower = text.lower()
    tech_skills, soft_skills = [], []
    for canonical, aliases, stype in SKILL_TAXONOMY:
        matched = any(re.search(rf"\b{re.escape(alias)}\b", lower) for alias in aliases)
        if matched:
            (tech_skills if stype == "technical" else soft_skills).append(canonical)

    return {
        "extracted_text": text.strip(),
        "word_count": len(words),
        "candidate_name": candidate_name,
        "email": email_match.group(0) if email_match else None,
        "phone": phone,
        "education": education,
        "projects": projects,
        "certifications": certifications,
        "experience": experience,
        "technical_skills": tech_skills,
        "soft_skills": soft_skills,
    }


def analyze_parsed_resume(parsed: dict) -> dict:
    has_contact = sum(1 for k in ("candidate_name", "email", "phone") if parsed.get(k))
    completeness = round(
        (has_contact / 3) * 25
        + (20 if parsed["education"] else 0)
        + (20 if parsed["technical_skills"] else 0)
        + (15 if parsed["projects"] else 0)
        + (10 if parsed["experience"] else 0)
        + (10 if parsed["certifications"] else 0)
    )
    tech_score = min(100, round((len(parsed["technical_skills"]) / 10) * 100))
    soft_score = min(100, round((len(parsed["soft_skills"]) / 4) * 100))
    proj_score = min(100, 0 if not parsed["projects"] else round(45 + min(len(parsed["projects"]), 4) * 13.75))
    exp_score = min(100, 0 if not parsed["experience"] else round(50 + min(len(parsed["experience"]), 4) * 12.5))

    quality = round(completeness * 0.25 + tech_score * 0.30 + soft_score * 0.10 + proj_score * 0.20 + exp_score * 0.15)

    strengths = []
    if len(parsed["technical_skills"]) >= 5:
        strengths.append(f"Strong technical breadth ({len(parsed['technical_skills'])} verified skills).")
    if parsed["projects"]:
        strengths.append("Includes practical project experience.")
    if parsed["experience"]:
        strengths.append("Documents internship or work history.")

    missing = []
    if not parsed["candidate_name"]:
        missing.append("Candidate name not identified.")
    if not parsed["email"]:
        missing.append("Email address missing.")
    if not parsed["phone"]:
        missing.append("Phone number not provided.")
    if not parsed["projects"]:
        missing.append("No dedicated Projects section detected.")
    if not parsed["experience"]:
        missing.append("No Work Experience / Internship section detected.")

    suggestions = []
    if len(parsed["technical_skills"]) < 6:
        suggestions.append("Add a structured Technical Skills matrix.")
    if not parsed["projects"]:
        suggestions.append("Add 2-3 technical projects with stack and outcomes.")
    if not parsed["soft_skills"]:
        suggestions.append("Highlight soft skills such as communication and problem solving.")

    tokens = [t for t in re.findall(r"[a-zA-Z0-9+#.-]{3,}", parsed["extracted_text"].lower()) if t not in STOPWORDS]
    keywords = [{"term": k, "count": v} for k, v in Counter(tokens).most_common(12)]

    return {
        "quality_score": quality,
        "completeness_score": completeness,
        "technical_score": tech_score,
        "soft_skill_score": soft_score,
        "project_score": proj_score,
        "experience_score": exp_score,
        "strengths": strengths,
        "missing_info": missing,
        "suggestions": suggestions,
        "keywords": keywords,
    }
