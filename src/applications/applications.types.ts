export interface Application {
  id: string;
  name: string;
  clientId: string;
  createdBy: string;
  createdAt: string;
}

export interface ApplicationCredentials {
  id: string;
  name: string;
  clientId: string;
  clientSecret: string;
}
