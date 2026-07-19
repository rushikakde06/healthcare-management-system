# from pydantic import BaseModel
# from typing import Optional, List


# class SingleIssue(BaseModel):
#     symptoms: str
#     severity: str = "mild"


# class PatientIssueRequest(BaseModel):
#     symptoms: str
#     severity: str = "mild"

# # Multiple issues at a time
# class MultipleIssuesRequest(BaseModel):
#     issues: List[SingleIssue]