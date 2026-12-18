from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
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

admin.site.register(CustomUser, UserAdmin)
admin.site.register(UserProfile)
admin.site.register(RecruiterProfile)
admin.site.register(Resume)
admin.site.register(ExtractedSkill)
admin.site.register(JobDescription)
admin.site.register(ResumeAnalysis)
admin.site.register(CareerPrediction)
admin.site.register(SkillGap)
admin.site.register(LearningRoadmap)
admin.site.register(ShortlistedCandidate)
