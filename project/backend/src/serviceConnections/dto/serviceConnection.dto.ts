export interface ServiceConnectionDto {
  serviceId: string;
  status: "connected" | "not_connected" | "reconnect_required" | "not_required";
  account: string | null;
}
