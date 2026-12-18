"""
Seed the 8 core CareerAI Job Descriptions into Django SQLite ORM.
Run: python seed_jobs.py
"""
import os
import django

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "careerai_project.settings")
django.setup()

from analyzer.models import JobDescription

SEED_ROLES = [
    ("Python Developer", "0-3 Years", "Build scalable Python backend services, REST APIs, and unit-tested modules.",
     ["Python", "OOP", "REST API", "SQL", "PostgreSQL", "Git", "Docker", "Pytest", "Flask", "FastAPI"],
     ["Problem Solving", "Communication", "Teamwork", "Analytical Thinking"]),
    ("Web Developer", "0-3 Years", "Develop responsive web apps with HTML5, CSS3, JavaScript, TypeScript, and React.",
     ["HTML5", "CSS3", "JavaScript", "TypeScript", "React", "Node.js", "REST API", "Git", "SQL"],
     ["Attention to Detail", "Communication", "Collaboration"]),
    ("Django Developer", "0-3 Years", "Architect full-stack web apps and APIs using Django, DRF, and PostgreSQL.",
     ["Python", "Django", "Django REST Framework", "PostgreSQL", "SQL", "HTML5", "CSS3", "JavaScript", "Git"],
     ["Problem Solving", "Time Management"]),
    ("Data Analyst", "0-3 Years", "Analyze operational datasets using SQL, Python, Pandas, Excel, and BI tools.",
     ["SQL", "Python", "Pandas", "NumPy", "Excel", "Power BI", "Tableau", "Statistics", "Data Visualization", "Matplotlib"],
     ["Analytical Thinking", "Communication", "Attention to Detail"]),
    ("Software Tester", "0-3 Years", "Execute manual and automated testing with Selenium, Pytest, Postman, and Jira.",
     ["Manual Testing", "Selenium", "Pytest", "API Testing", "Postman", "SQL", "Jira", "Git", "Java", "Python"],
     ["Attention to Detail", "Communication"]),
    ("Java Developer", "0-3 Years", "Build enterprise backend microservices with Java, Spring Boot, Hibernate, and SQL.",
     ["Java", "Spring Boot", "Hibernate", "SQL", "MySQL", "REST API", "OOP", "Git", "Maven", "JUnit"],
     ["Problem Solving", "Teamwork", "Analytical Thinking"]),
    ("UI/UX Designer", "0-3 Years", "Design wireframes, prototypes, and accessible interfaces using Figma and UX research.",
     ["Figma", "Wireframing", "Prototyping", "User Research", "Design Systems", "HTML5", "CSS3", "Accessibility", "Typography", "Usability Testing"],
     ["Creativity", "Communication", "Collaboration"]),
    ("Machine Learning Engineer", "0-3 Years", "Train and evaluate ML/DL models using Python, Scikit-learn, TensorFlow, Keras, and NLP.",
     ["Python", "Machine Learning", "Scikit-learn", "TensorFlow", "Keras", "NLP", "Pandas", "NumPy", "SQL", "Deep Learning"],
     ["Analytical Thinking", "Problem Solving", "Communication"]),
]


def run():
    created = 0
    for title, exp, desc, tech, soft in SEED_ROLES:
        _, was_created = JobDescription.objects.get_or_create(
            title=title,
            is_system_role=True,
            defaults={
                "company": "CareerAI Benchmark Role",
                "category": title,
                "experience_level": exp,
                "description": desc,
                "required_technical_skills": tech,
                "required_soft_skills": soft,
            },
        )
        if was_created:
            created += 1
    print(f"Seeded {created} new system job roles (total: {JobDescription.objects.filter(is_system_role=True).count()}).")


if __name__ == "__main__":
    run()
