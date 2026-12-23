export interface RoleDto {
  id: number;
  name: string;
  description: string;
}

export interface UserDto {
  id: number;
  tenantId?: number | null;
  fullName: string;
  username: string;
  email: string;
  role: string;
  lastLoginDate?: string | null;
}

export interface AuthResponseDto {
  token: string;
  refreshToken: string;
  user: UserDto;
}

export interface LoginRequestDto {
  usernameOrEmail: string;
  password: string;
}

export interface RegisterUserDto {
  fullName: string;
  username: string;
  email: string;
  password: string;
  roleId: number;
}

export interface UpdateUserRoleDto {
  roleId: number;
}
