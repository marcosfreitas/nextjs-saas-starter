/**
 * @jest-environment node
 */
import { GetUserService } from '../get-user.service';
import { UpdateUserProfileService } from '../update-user-profile.service';
import { ResourceNotFoundError } from '@/shared/errors';
import type { IUserRepository } from '@/core/users/contracts';
import type { User } from '@/core/users/entities/user';

const USER: User = { id: 'u1', email: 'a@example.com', name: 'Ana', createdAt: new Date(0) };

function repo(overrides: Partial<IUserRepository> = {}): IUserRepository {
  return {
    findById: jest.fn(async () => USER),
    findByEmail: jest.fn(async () => USER),
    upsert: jest.fn(async () => USER),
    ...overrides,
  };
}

describe('GetUserService', () => {
  it('returns the user', async () => {
    await expect(new GetUserService(repo()).execute('u1')).resolves.toEqual(USER);
  });

  it('throws ResourceNotFoundError (404) when the row does not exist', async () => {
    const service = new GetUserService(repo({ findById: jest.fn(async () => null) }));
    await expect(service.execute('u1')).rejects.toBeInstanceOf(ResourceNotFoundError);
    await expect(service.execute('u1')).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe('UpdateUserProfileService', () => {
  it('writes only the id, email and name it was given', async () => {
    const users = repo();
    const input = { id: 'u1', email: 'a@example.com', name: 'Ana Lima' };
    await expect(new UpdateUserProfileService(users).execute(input)).resolves.toEqual(USER);
    expect(users.upsert).toHaveBeenCalledWith(input);
  });
});
