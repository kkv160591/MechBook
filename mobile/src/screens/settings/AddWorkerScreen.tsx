import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
  Platform,
} from "react-native"
import { useEffect, useState } from "react"
import { Feather } from "@expo/vector-icons"
import { useNavigation, useRoute } from "@react-navigation/native"

import {
  createWorker,
  updateWorker,
} from "../../services/workerService"

import { useTranslation } from "../../context/LanguageContext"
import { PREDEFINED_WORKER_ROLES } from "../../utils/workerRoles"

interface FormErrors {
  name?: string
  role?: string
  phone?: string
  pin?: string
  confirmPin?: string
}

export default function AddWorkerScreen() {
  const navigation: any = useNavigation()
  const route: any = useRoute()
  const { t, language } = useTranslation()

  // --------------------------------------------------
  // ADD / EDIT MODE
  // --------------------------------------------------

  const editingWorker = route.params?.worker
  const isEditMode = !!editingWorker

  // --------------------------------------------------
  // FORM STATE
  // --------------------------------------------------

  const [name, setName] = useState("")
  const [role, setRole] = useState("")
  const [roleText, setRoleText] = useState("")
  const [phone, setPhone] = useState("")
  const [pin, setPin] = useState("")
  const [confirmPin, setConfirmPin] = useState("")

  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const [errors, setErrors] = useState<FormErrors>({})

  // --------------------------------------------------
  // LOAD WORKER DATA WHEN EDITING
  // --------------------------------------------------

  useEffect(() => {
    if (!editingWorker) {
      return
    }

    setName(editingWorker.name || "")
    const savedRole = editingWorker.role || ""
    setRole(savedRole)
    const predefinedRole = PREDEFINED_WORKER_ROLES.find((item) => item.value === savedRole)
    setRoleText(predefinedRole ? t(predefinedRole.labelKey) : savedRole)
    setPhone(editingWorker.phone || "")

    // Never pre-fill an existing PIN.
    // PIN is handled separately using Change PIN.
    setPin("")
    setConfirmPin("")
  }, [editingWorker])

  useEffect(() => {
    const predefinedRole = PREDEFINED_WORKER_ROLES.find((item) => item.value === role)
    if (predefinedRole) {
      setRoleText(t(predefinedRole.labelKey))
    }
  }, [language, role])

  // --------------------------------------------------
  // ROLE DROPDOWN
  // --------------------------------------------------

  const filteredRoles = PREDEFINED_WORKER_ROLES.filter((item) =>
    item.value.toLowerCase().includes(roleText.toLowerCase()) ||
    t(item.labelKey).toLowerCase().includes(roleText.toLowerCase())
  )

  const handleSelectRole = (selectedRole: string) => {
    setRole(selectedRole)
    const predefinedRole = PREDEFINED_WORKER_ROLES.find((item) => item.value === selectedRole)
    setRoleText(predefinedRole ? t(predefinedRole.labelKey) : selectedRole)
    setIsDropdownOpen(false)

    if (errors.role) {
      setErrors((prev) => ({
        ...prev,
        role: undefined,
      }))
    }
  }

  // --------------------------------------------------
  // VALIDATION
  // --------------------------------------------------

  const validate = (): boolean => {
    const newErrors: FormErrors = {}

    // Name
    if (!name.trim()) {
      newErrors.name =
        t("workers.validation.nameReq")
    } else if (name.trim().length > 50) {
      newErrors.name = t("staticUI.common.maxLength").replace("{count}", "50")
    }

    // Role
    if (!role.trim()) {
      newErrors.role =
        t("workers.validation.roleReq")
    } else if (role.trim().length > 30) {
      newErrors.role = t("staticUI.common.maxLength").replace("{count}", "30")
    }

    // Phone
    const phoneRegex = /^[6-9]\d{9}$/

    if (!phone.trim()) {
      newErrors.phone =
        t("workers.validation.phoneReq")
    } else if (!phoneRegex.test(phone)) {
      newErrors.phone =
        t("workers.validation.phoneValid")
    }

    // ------------------------------------------------
    // PIN
    // ------------------------------------------------
    // PIN is required only while creating a worker.
    // Editing a worker does NOT require a PIN because
    // PIN changes are handled by the Change PIN feature.
    // ------------------------------------------------

    if (!isEditMode) {
      if (!pin) {
        newErrors.pin =
          t("workers.validation.pinReq")
      } else if (pin.length !== 4) {
        newErrors.pin = t("register.validation.pinLength")
      }

      if (!confirmPin) {
        newErrors.confirmPin = t("register.validation.pinReq")
      } else if (pin !== confirmPin) {
        newErrors.confirmPin =
          t("workers.validation.pinMatch")
      }
    }

    setErrors(newErrors)

    return Object.keys(newErrors).length === 0
  }

  // --------------------------------------------------
  // SAVE / UPDATE WORKER
  // --------------------------------------------------

  const saveWorker = async () => {
    if (!validate()) {
      return
    }

    try {
      if (isEditMode) {
        // --------------------------------------------
        // UPDATE EXISTING WORKER
        // --------------------------------------------

        await updateWorker(editingWorker.workerId, {
          name: name.trim(),
          role: role.trim(),
          phone,
        })

        Alert.alert(
          t("common.successTitle") ,
          t("workers.updateSuccess")
        )
      } else {
        // --------------------------------------------
        // CREATE NEW WORKER
        // --------------------------------------------

        await createWorker({
          name: name.trim(),
          role: role.trim(),
          phone,
          pin,
        })

        Alert.alert(
          t("common.successTitle") ,
          t("workers.addSuccess")
        )
      }

      navigation.goBack()
    } catch (error: any) {
      console.error(
        isEditMode
          ? "[Worker] Failed to update worker."
          : "[Worker] Failed to create worker."
      )

      Alert.alert(
        t("common.errorTitle") ,
        error?.response?.data?.message ||
          (isEditMode
            ?             t("workers.updateError")
            : t("workers.addError") )
      )
    }
  }

  // --------------------------------------------------
  // FIELD LABEL
  // --------------------------------------------------

  const FieldLabel = ({
    label,
    required,
  }: {
    label: string
    required?: boolean
  }) => (
    <View style={styles.labelContainer}>
      <Text style={styles.label}>{label}</Text>

      {required && (
        <Text style={styles.requiredStar}> *</Text>
      )}
    </View>
  )

  // --------------------------------------------------
  // UI
  // --------------------------------------------------

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: "#F3F4F6",
      }}
    >
      <ScrollView
        style={styles.container}
        keyboardShouldPersistTaps="handled"
        nestedScrollEnabled={true}
        showsVerticalScrollIndicator={false}
      >
        {/* ==========================================
            TOP BAR
        ========================================== */}

        <View style={styles.headerBar}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            activeOpacity={0.7}
          >
            <Feather
              name="arrow-left"
              size={24}
              color="#111827"
            />
          </TouchableOpacity>

          <View style={styles.headerTextContainer}>
            <Text style={styles.heading}>
              {isEditMode
                ? t("workers.editWorker")
                : t("workers.addWorkerTitle") }
            </Text>

            <Text style={styles.subHeading}>
              {isEditMode
                ? t("workers.workerDetailsSubtitle")
                : t("workers.addWorkerSubtitle") }
            </Text>
          </View>
        </View>

        {/* ==========================================
            WORKER DETAILS CARD
        ========================================== */}

        <View style={styles.card}>
          {/* NAME */}

          <FieldLabel
            label={
              t("workers.placeholders.name")
            }
            required
          />

          <TextInput
            testID="worker-name-input"
            style={[
              styles.input,
              errors.name && styles.inputError,
            ]}
            value={name}
            maxLength={50}
            onChangeText={(val) => {
              setName(val)

              if (errors.name) {
                setErrors((prev) => ({
                  ...prev,
                  name: undefined,
                }))
              }
            }}
          />

          {errors.name && (
            <Text style={styles.errorText}>
              {errors.name}
            </Text>
          )}

          {/* ROLE */}

          <FieldLabel
            label={
              t("workers.placeholders.role")
            }
            required
          />

          <View style={{ zIndex: 1000 }}>
            <View style={styles.comboboxInputWrapper}>
              <TextInput
                testID="worker-role-input"
                style={[
                  styles.input,
                  {
                    paddingRight: 40,
                  },
                  errors.role && styles.inputError,
                ]}
                value={roleText}
                onFocus={() => setIsDropdownOpen(true)}
                onChangeText={(val) => {
                  setRole(val)
                  setRoleText(val)
                  setIsDropdownOpen(true)

                  if (errors.role) {
                    setErrors((prev) => ({
                      ...prev,
                      role: undefined,
                    }))
                  }
                }}
              />

              <TouchableOpacity
                style={styles.chevronButton}
                onPress={() =>
                  setIsDropdownOpen(!isDropdownOpen)
                }
              >
                <Text style={styles.chevronText}>
                  {isDropdownOpen ? "▲" : "▼"}
                </Text>
              </TouchableOpacity>
            </View>

            {/* ROLE SUGGESTIONS */}

            {isDropdownOpen &&
              filteredRoles.length > 0 && (
                <View
                  style={styles.dropdownListContainer}
                >
                  <ScrollView
                    style={{ maxHeight: 180 }}
                    nestedScrollEnabled={true}
                    keyboardShouldPersistTaps="handled"
                  >
                    {filteredRoles.map((item) => (
                      <TouchableOpacity
                        key={item.value}
                        style={styles.dropdownOption}
                        onPress={() =>
                          handleSelectRole(item.value)
                        }
                      >
                        <Text
                          style={
                            styles.dropdownOptionText
                          }
                        >
                          {t(item.labelKey)}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              )}
          </View>

          {errors.role && (
            <Text style={styles.errorText}>
              {errors.role}
            </Text>
          )}

          {/* PHONE */}

          <FieldLabel
            label={
              t("workers.placeholders.phone")
            }
            required
          />

          <TextInput
            testID="worker-phone-input"
            style={[
              styles.input,
              errors.phone && styles.inputError,
            ]}
            value={phone}
            maxLength={10}
            keyboardType="number-pad"
            onChangeText={(val) => {
              const numeric = val.replace(
                /[^0-9]/g,
                ""
              )

              setPhone(numeric)

              if (errors.phone) {
                setErrors((prev) => ({
                  ...prev,
                  phone: undefined,
                }))
              }
            }}
          />

          {errors.phone && (
            <Text style={styles.errorText}>
              {errors.phone}
            </Text>
          )}

          {/* ========================================
              PIN FIELDS

              Only shown while ADDING.
              Editing uses the separate Change PIN
              feature on Worker Details.
          ======================================== */}

          {!isEditMode && (
            <>
              {/* PIN */}

              <FieldLabel
                label={
                  t("workers.placeholders.pin")
                }
                required
              />

              <TextInput
                testID="worker-pin-input"
                style={[
                  styles.input,
                  errors.pin && styles.inputError,
                ]}
                value={pin}
                onChangeText={(val) => {
                  const numeric = val.replace(
                    /[^0-9]/g,
                    ""
                  )

                  setPin(numeric)

                  if (errors.pin) {
                    setErrors((prev) => ({
                      ...prev,
                      pin: undefined,
                    }))
                  }
                }}
                keyboardType="number-pad"
                secureTextEntry
                maxLength={4}
              />

              {errors.pin && (
                <Text style={styles.errorText}>
                  {errors.pin}
                </Text>
              )}

              {/* CONFIRM PIN */}

              <FieldLabel
                label={
                  t("workers.placeholders.confirmPin")
                }
                required
              />

              <TextInput
                testID="worker-confirm-pin-input"
                style={[
                  styles.input,
                  errors.confirmPin &&
                    styles.inputError,
                ]}
                value={confirmPin}
                onChangeText={(val) => {
                  const numeric = val.replace(
                    /[^0-9]/g,
                    ""
                  )

                  setConfirmPin(numeric)

                  if (errors.confirmPin) {
                    setErrors((prev) => ({
                      ...prev,
                      confirmPin: undefined,
                    }))
                  }
                }}
                keyboardType="number-pad"
                secureTextEntry
                maxLength={4}
              />

              {errors.confirmPin && (
                <Text style={styles.errorText}>
                  {errors.confirmPin}
                </Text>
              )}
            </>
          )}
        </View>

        {/* ==========================================
            SAVE BUTTON
        ========================================== */}

        <TouchableOpacity
          style={styles.saveBtn}
          activeOpacity={0.8}
          onPress={saveWorker}
        >
          <Text style={styles.saveText}>
            {isEditMode
              ? t("common.save")
              : t("workers.saveWorker") }
          </Text>
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 18,
  },

  headerBar: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
    marginTop: 10,
  },

  backButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },

  headerTextContainer: {
    flex: 1,
  },

  heading: {
    fontSize: 26,
    fontWeight: "bold",
    color: "#111827",
  },

  subHeading: {
    color: "#6B7280",
    fontSize: 14,
    marginTop: 2,
  },

  card: {
    backgroundColor: "white",
    borderRadius: 20,
    padding: 18,
    marginBottom: 16,
  },

  labelContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6,
    marginTop: 8,
  },

  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
  },

  requiredStar: {
    color: "#DC2626",
    fontSize: 14,
    fontWeight: "bold",
  },

  input: {
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    padding: 14,
    marginBottom: 4,
    fontSize: 15,
    color: "#111827",

    ...(Platform.OS === "web"
      ? ({
          outlineStyle: "none",
        } as any)
      : {}),
  },

  comboboxInputWrapper: {
    position: "relative",
    justifyContent: "center",
  },

  chevronButton: {
    position: "absolute",
    right: 12,
    padding: 6,
  },

  chevronText: {
    fontSize: 12,
    color: "#6B7280",
  },

  dropdownListContainer: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 8,
    marginTop: 4,
    elevation: 4,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },

  dropdownOption: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },

  dropdownOptionText: {
    fontSize: 14,
    color: "#111827",
  },

  inputError: {
    borderColor: "#DC2626",
    backgroundColor: "#FEF2F2",
  },

  errorText: {
    color: "#DC2626",
    fontSize: 12,
    marginBottom: 8,
    marginLeft: 4,
    fontWeight: "500",
  },

  saveBtn: {
    backgroundColor: "#2563EB",
    padding: 18,
    borderRadius: 18,
    alignItems: "center",
    marginTop: 8,
  },

  saveText: {
    color: "white",
    fontWeight: "bold",
    fontSize: 16,
  },
})