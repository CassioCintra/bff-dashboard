export interface Flag {
  id: number;
  flagName: string;
  serviceName: string;
  type: string;
  rollout: number | null;
  environments: Record<string, boolean>;
  tags: string[];
  owner: string | null;
  expiresAt: string | null;
  enabled: boolean;
}
