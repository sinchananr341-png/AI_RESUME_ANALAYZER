"""
Standalone Training Script for CareerAI (Scikit-learn Decision Tree + TensorFlow/Keras ANN).
Generates a labeled 640-sample synthetic dataset, performs an 80/20 stratified split,
evaluates both models, and saves model files into django_reference/saved_models/.
"""
import json
import os
import numpy as np
import pandas as pd
from analyzer.ml_pipeline import CAREER_CATEGORIES, FEATURE_SKILLS, train_and_save_career_models

ROLE_CORE = {
    "Python Developer": ["Python", "OOP", "REST API", "SQL", "Git"],
    "Web Developer": ["HTML5", "CSS3", "JavaScript", "React", "Git"],
    "Django Developer": ["Python", "Django", "Django REST Framework", "PostgreSQL", "SQL"],
    "Data Analyst": ["SQL", "Python", "Pandas", "Excel", "Statistics"],
    "Software Tester": ["Manual Testing", "Selenium", "API Testing", "Postman", "Jira"],
    "Java Developer": ["Java", "Spring Boot", "Hibernate", "SQL", "OOP"],
    "UI/UX Designer": ["Figma", "Wireframing", "Prototyping", "User Research", "Design Systems"],
    "Machine Learning Engineer": ["Python", "Machine Learning", "Scikit-learn", "TensorFlow", "NLP"],
}


def generate_synthetic_dataset(samples_per_class: int = 80, seed: int = 42):
    rng = np.random.default_rng(seed)
    skill_idx = {s: i for i, s in enumerate(FEATURE_SKILLS)}
    rows, labels = [], []

    for c_idx, category in enumerate(CAREER_CATEGORIES):
        core = ROLE_CORE[category]
        for n in range(samples_per_class):
            vec = np.zeros(len(FEATURE_SKILLS) + 2, dtype=np.float32)
            for s in core:
                if s in skill_idx and rng.random() < 0.84:
                    vec[skill_idx[s]] = 1.0
            vec[skill_idx[core[n % len(core)]]] = 1.0
            vec[skill_idx[core[(n + 1) % len(core)]]] = 1.0
            for i in range(len(FEATURE_SKILLS)):
                if vec[i] == 0.0 and rng.random() < 0.055:
                    vec[i] = 1.0
            vec[-2] = round(float(0.4 + rng.random() * 0.6), 3)
            vec[-1] = round(float(0.5 + rng.random() * 0.5), 3)
            rows.append(vec)
            labels.append(c_idx)

    return np.array(rows), np.array(labels)


def main():
    os.makedirs("saved_models", exist_ok=True)
    X, y = generate_synthetic_dataset()
    df = pd.DataFrame(X, columns=FEATURE_SKILLS + ["project_norm", "edu_norm"])
    df["career_label"] = [CAREER_CATEGORIES[i] for i in y]
    df.to_csv("saved_models/synthetic_dataset.csv", index=False)

    metrics = train_and_save_career_models(X, y, out_dir="saved_models")
    with open("saved_models/evaluation_metrics.json", "w", encoding="utf-8") as f:
        json.dump(metrics, f, indent=2)

    print("Training complete. Evaluation summary:")
    print(json.dumps(metrics, indent=2))


if __name__ == "__main__":
    main()
