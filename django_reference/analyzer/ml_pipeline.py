"""
CareerAI — PDF Text Extraction & ML Pipeline (Scikit-learn + TensorFlow/Keras + PyMuPDF)
Reference training & inference module for local Python/Django deployment.
"""
import os
import re
import joblib
import numpy as np
import fitz  # PyMuPDF
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.model_selection import train_test_split
from sklearn.tree import DecisionTreeClassifier
from sklearn.metrics import accuracy_score, precision_recall_fscore_support
from tensorflow import keras

CAREER_CATEGORIES = [
    "Python Developer",
    "Web Developer",
    "Django Developer",
    "Data Analyst",
    "Software Tester",
    "Java Developer",
    "UI/UX Designer",
    "Machine Learning Engineer",
]

FEATURE_SKILLS = [
    "Python", "OOP", "Django", "Django REST Framework", "Flask", "FastAPI",
    "JavaScript", "TypeScript", "React", "HTML5", "CSS3", "Node.js", "Tailwind CSS",
    "SQL", "PostgreSQL", "MySQL", "MongoDB", "Git", "Docker", "REST API",
    "Pandas", "NumPy", "Excel", "Power BI", "Tableau", "Statistics", "Data Visualization",
    "Manual Testing", "Selenium", "Pytest", "API Testing", "Postman", "Jira",
    "Java", "Spring Boot", "Hibernate", "Maven", "JUnit",
    "Figma", "Wireframing", "Prototyping", "User Research", "Design Systems",
    "Machine Learning", "Scikit-learn", "TensorFlow", "Keras", "NLP", "Deep Learning",
]


def extract_pdf_text(file_bytes: bytes) -> str:
    """Extract text from a PDF byte buffer using PyMuPDF (fitz)."""
    doc = fitz.open(stream=file_bytes, filetype="pdf")
    pages = [page.get_text("text") for page in doc]
    text = "\n".join(pages).strip()
    if len(text) < 25:
        raise ValueError("No readable text extracted from uploaded PDF.")
    return text


def compute_tfidf_job_match(resume_text: str, job_texts: list[str]) -> list[float]:
    """Compute TF-IDF + Cosine Similarity percentages between a resume and job descriptions."""
    vectorizer = TfidfVectorizer(stop_words="english", ngram_range=(1, 2))
    matrix = vectorizer.fit_transform([resume_text] + job_texts)
    sims = cosine_similarity(matrix[0:1], matrix[1:]).flatten()
    return [round(float(s) * 100.0, 1) for s in sims]


def train_and_save_career_models(X: np.ndarray, y: np.ndarray, out_dir: str = "saved_models") -> dict:
    """Train Decision Tree & Keras ANN on an 80/20 stratified split and persist artifacts."""
    os.makedirs(out_dir, exist_ok=True)
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.20, random_state=42, stratify=y
    )

    # 1. Decision Tree Classifier
    dt = DecisionTreeClassifier(max_depth=8, min_samples_split=4, random_state=42)
    dt.fit(X_train, y_train)
    dt_preds = dt.predict(X_test)
    dt_acc = accuracy_score(y_test, dt_preds)
    dt_p, dt_r, dt_f1, _ = precision_recall_fscore_support(y_test, dt_preds, average="macro", zero_division=0)
    joblib.dump(dt, os.path.join(out_dir, "decision_tree.joblib"))

    # 2. Artificial Neural Network (TensorFlow/Keras)
    ann = keras.Sequential([
        keras.layers.Input(shape=(X.shape[1],)),
        keras.layers.Dense(32, activation="relu"),
        keras.layers.Dense(16, activation="relu"),
        keras.layers.Dense(len(CAREER_CATEGORIES), activation="softmax"),
    ])
    ann.compile(optimizer="adam", loss="sparse_categorical_crossentropy", metrics=["accuracy"])
    ann.fit(X_train, y_train, epochs=45, batch_size=16, verbose=0)
    ann_probs = ann.predict(X_test, verbose=0)
    ann_preds = np.argmax(ann_probs, axis=1)
    ann_acc = accuracy_score(y_test, ann_preds)
    ann_p, ann_r, ann_f1, _ = precision_recall_fscore_support(y_test, ann_preds, average="macro", zero_division=0)
    ann.save(os.path.join(out_dir, "career_ann.keras"))

    return {
        "decision_tree": {"accuracy": dt_acc, "precision": dt_p, "recall": dt_r, "f1": dt_f1},
        "ann": {"accuracy": ann_acc, "precision": ann_p, "recall": ann_r, "f1": ann_f1},
    }
