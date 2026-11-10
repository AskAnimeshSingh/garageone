export type PlatformOverview = {
  tenants: number;
  activeTenants: number;
  branches: number;
  users: number;
  openApprovals: number;
  pendingPrivacy: number;
  openSyncConflicts: number;
  integrationsEnabled: number;
  demoMode: boolean;
  planCode: string;
  usage: {
    users: number;
    maxUsers: number;
    vehicles: number;
    maxVehicles: number;
    locations: number;
    maxLocations: number;
  };
};
