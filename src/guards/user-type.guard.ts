import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserType } from '../domain/identity/enums/user-types.enum';
import { Role } from '../domain/identity/enums/roles.enum';

@Injectable()
export class UserTypeGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const rawUserType = this.reflector.get<UserType | UserType[]>('userType', context.getHandler()) ||
                        this.reflector.get<UserType | UserType[]>('userType', context.getClass());

    const requiredUserType = rawUserType
      ? (Array.isArray(rawUserType) ? rawUserType : [rawUserType])
      : [];

    if (requiredUserType.length === 0) {
      return true; // No user type restriction
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException('User not authenticated');
    }

    if (user.role === Role.Root) {
      return true;
    }

    if (!requiredUserType.includes(user.userType)) {
      const allowedTypes = requiredUserType.join(' or ');
      throw new ForbiddenException(`Access denied. This endpoint is only accessible to ${allowedTypes} users.`);
    }

    return true;
  }
}
