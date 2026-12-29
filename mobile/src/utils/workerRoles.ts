export const PREDEFINED_WORKER_ROLES = [
  { value: "Senior Mechanic", labelKey: "staticUI.workerRoles.seniorMechanic" },
  { value: "Junior Mechanic", labelKey: "staticUI.workerRoles.juniorMechanic" },
  { value: "Helper", labelKey: "staticUI.workerRoles.helper" },
  { value: "Auto Electrician", labelKey: "staticUI.workerRoles.autoElectrician" },
  { value: "AC Specialist", labelKey: "staticUI.workerRoles.acSpecialist" },
  { value: "Denter", labelKey: "staticUI.workerRoles.denter" },
  { value: "Painter", labelKey: "staticUI.workerRoles.painter" },
  { value: "Detailer", labelKey: "staticUI.workerRoles.detailer" },
  { value: "Washing Staff", labelKey: "staticUI.workerRoles.washingStaff" },
  { value: "Service Advisor", labelKey: "staticUI.workerRoles.serviceAdvisor" },
  { value: "Quality Inspector", labelKey: "staticUI.workerRoles.qualityInspector" },
  { value: "Storekeeper", labelKey: "staticUI.workerRoles.storekeeper" },
] as const

export const getWorkerRoleLabelKey = (role: string): string | undefined =>
  PREDEFINED_WORKER_ROLES.find((item) => item.value === role)?.labelKey

export const localizeWorkerRole = (
  role: string | null | undefined,
  t: (keyPath: string) => string
): string => {
  if (!role) return ""
  const labelKey = getWorkerRoleLabelKey(role)
  return labelKey ? t(labelKey) : role
}
