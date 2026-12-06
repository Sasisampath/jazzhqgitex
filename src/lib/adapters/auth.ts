/**
 * Auth adapter boundary. The demo keeps a member in memory for this tab only.
 * Production replaces DemoAuth with the existing JazzHQ identity (server-validated session);
 * nothing here should be mistaken for access control.
 */
export type Member = { name: string; role: string; company: string; interests: string[]; demo: true };

export interface AuthAdapter {
  readonly label: string;
  join(input: Omit<Member, "demo">): Promise<Member>;
  signOut(): Promise<void>;
}

export const DemoAuth: AuthAdapter = {
  label: "Demo session — stays in this tab, nothing is sent",
  async join(input) {
    return { ...input, demo: true };
  },
  async signOut() {},
};
