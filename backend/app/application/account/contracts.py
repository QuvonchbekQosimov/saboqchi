from typing import Annotated

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints

MIN_PASSWORD_LENGTH = 15
MAX_PASSWORD_LENGTH = 128


class LoginDetails(BaseModel):
    model_config = ConfigDict(strict=True)
    email: EmailStr
    password: str = Field(min_length=1, max_length=MAX_PASSWORD_LENGTH)


class RegistrationDetails(LoginDetails):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=64)]
    password: str = Field(min_length=MIN_PASSWORD_LENGTH, max_length=MAX_PASSWORD_LENGTH)


class RecoveryDetails(LoginDetails):
    code: str = Field(pattern=r"^[A-Za-z0-9_-]{43}$")
    password: str = Field(min_length=MIN_PASSWORD_LENGTH, max_length=MAX_PASSWORD_LENGTH)


class EmailDetails(BaseModel):
    email: EmailStr


class EmailCode(BaseModel):
    code: str = Field(pattern=r"^[A-Za-z0-9_-]{43}$")


class ProfileDetails(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=64)]


class PasswordChange(BaseModel):
    current: str = Field(min_length=1, max_length=MAX_PASSWORD_LENGTH)
    password: str = Field(min_length=MIN_PASSWORD_LENGTH, max_length=MAX_PASSWORD_LENGTH)


class AccountDeletion(BaseModel):
    password: str = Field(min_length=1, max_length=MAX_PASSWORD_LENGTH)
