import { InventoryPart } from "./inventory"

export type Service = {
  id: string
  name: string
  estimatedPrice: number
  actualPrice?: number
}

export type Job = {
  id: string
  vehicle: string
  customer: string
  services: Service[]
  status: string
}

export type RootStackParamList = {
  Login: undefined
  Dashboard: undefined
  Reports: undefined
  WorkerDashboard: undefined
  CreateJob: undefined
  EditJobScreen: undefined
  BottomTabs: undefined
  Jobs: undefined
  JobDetail: { job: Job }
  Invoice: { job: Job }
  CustomerDetail: {
    customer: any
  }
  AddCustomer: undefined
  EditCustomer: undefined
  Inventory: undefined
  PartDetails: { part: InventoryPart }
  Settings: undefined
  Help: undefined
  GarageProfile: undefined
  Workers: undefined
  ServiceTypes: undefined
  GSTConfig: undefined
  InvoiceSettings: undefined
  NotificationSettings: undefined
  Backup: undefined
  PlanUsage: undefined
  Language: undefined
  WorkerDetails: undefined
  LoginHistory: undefined
  AddWorker: undefined
  AddServiceType: undefined
  EditServiceType: undefined
  Notifications: undefined
  Register: undefined
  ForgotPin: undefined
  VerifyPinOtp: undefined
  ResetPin: undefined
  AddEditPart: {
    mode?: "add" | "edit"
    part?: any
  } | undefined
}