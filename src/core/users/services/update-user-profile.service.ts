import type { IUserRepository } from '../contracts';
import type { User } from '../entities/user';

export interface UpdateUserProfileInput {
  /** Always the signed-in user's own id and email, taken from the session. */
  id: string;
  email: string;
  name: string;
}

export class UpdateUserProfileService {
  constructor(private readonly users: IUserRepository) {}

  async execute(input: UpdateUserProfileInput): Promise<User> {
    return this.users.upsert({ id: input.id, email: input.email, name: input.name });
  }
}
