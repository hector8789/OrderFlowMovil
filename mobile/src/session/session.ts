import type { LoginMutation } from '@/graphql/generated/graphql';

export type Session = LoginMutation['login'];

export interface SessionStorage {
  load(): Promise<Session | null>;
  save(session: Session): Promise<void>;
  clear(): Promise<void>;
}
