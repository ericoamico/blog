import { ForbiddenException } from '@nestjs/common';
import { UsersController } from './users.controller.js';
import type { UsersService } from './users.service.js';

describe('UsersController', () => {
  const service = { update: vi.fn(), remove: vi.fn() };
  const controller = new UsersController(service as unknown as UsersService);

  it('refuses to change or delete another account', () => {
    expect(() => controller.update(1, {}, 2)).toThrow(ForbiddenException);
    expect(() => controller.remove(1, 2)).toThrow(ForbiddenException);
    expect(service.update).not.toHaveBeenCalled();
    expect(service.remove).not.toHaveBeenCalled();
  });
});
