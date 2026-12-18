from django.urls import path
from . import views

urlpatterns = [
    path("", views.dashboard_view, name="dashboard"),
    path("register/", views.register_view, name="register"),
    path("login/", views.login_view, name="login"),
    path("logout/", views.logout_view, name="logout"),
    path("upload/", views.upload_resume_view, name="upload_resume"),
    path("resume/<int:resume_id>/delete/", views.delete_resume_view, name="delete_resume"),
    path("analysis/", views.resume_analysis_view, name="resume_analysis_latest"),
    path("analysis/<int:resume_id>/", views.resume_analysis_view, name="resume_analysis"),
    path("matching/", views.job_matching_view, name="job_matching"),
    path("career/", views.career_recommendations_view, name="career_recommendations"),
    path("skill-gap/", views.skill_gap_view, name="skill_gap"),
    path("roadmap/", views.learning_roadmap_view, name="learning_roadmap"),
    path("recruiter/", views.recruiter_dashboard_view, name="recruiter_dashboard"),
    path("profile/", views.profile_view, name="profile"),
    path("report/<int:resume_id>/pdf/", views.download_pdf_report_view, name="download_pdf_report"),
]
