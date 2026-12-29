import { useState, useRef, useEffect } from "react"
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator
} from "react-native"
import { Country, State, City } from "country-state-city"
import { useNavigation } from "@react-navigation/native"
import { Feather, Ionicons } from "@expo/vector-icons"
import { useTranslation } from "../../context/LanguageContext"
import { getGarageProfile, updateGarageProfile } from "../../services/garageService"

const VEHICLE_SPECIALIZATIONS = [
  { id: "2-Wheeler", labelKey: "garageProfile.vehicles.twoWheeler" },
  { id: "3-Wheeler", labelKey: "garageProfile.vehicles.threeWheeler" },
  { id: "Car & SUV", labelKey: "garageProfile.vehicles.carSuv" },
  { id: "Light Commercial", labelKey: "garageProfile.vehicles.lightCommercial" },
  { id: "Heavy Commercial", labelKey: "garageProfile.vehicles.heavyCommercial" },
  { id: "Electric Vehicles (EV)", labelKey: "garageProfile.vehicles.ev" }
]

export default function GarageProfileScreen() {
  const { t } = useTranslation()
  const navigation: any = useNavigation()

  const scrollViewRef = useRef<ScrollView>(null)

  const [loading, setLoading] = useState(false)
  const [fetching, setFetching] = useState(true)

  // Profile Fields
  const [ownerName, setOwnerName] = useState("")
  const [phone, setPhone] = useState("")
  const [garageName, setGarageName] = useState("")
  const [gstNumber, setGstNumber] = useState("")
  const [email, setEmail] = useState("")
  const [address1, setAddress1] = useState("")
  const [address2, setAddress2] = useState("")

  // Location States
  const [selectedCountryIso, setSelectedCountryIso] = useState("IN")
  const [country, setCountry] = useState("India")

  const [selectedStateIso, setSelectedStateIso] = useState("")
  const [state, setState] = useState("")

  const [city, setCity] = useState("")
  const [pincode, setPincode] = useState("")

  // Inline Searchable Dropdown Active States ('country' | 'state' | 'city' | null)
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState("")

  // Vehicle Types Selection state
  const [selectedVehicles, setSelectedVehicles] = useState<string[]>(["2-Wheeler", "Car & SUV"])

  // Field errors state object
  const [errors, setErrors] = useState<{ [key: string]: string }>({})

  // Fetch existing profile data on mount
  useEffect(() => {
    loadGarageProfile()
  }, [])

  const loadGarageProfile = async () => {
    try {
      setFetching(true)

      const response = await getGarageProfile()
      const data = response?.garage || response?.data || response

      if (data) {
        setGarageName(data.garageName || "")
        setOwnerName(data.ownerName || "")
        setPhone(data.phone || "")
        setGstNumber(data.gstNumber || "")
        setEmail(data.email || "")
        setPincode(data.pincode || "")

        // Handle address parsing if split or stored as a single string
        if (data.address) {
          const addressParts = data.address.split(",")
          setAddress1(addressParts[0]?.trim() || "")
          setAddress2(addressParts.slice(1).join(",").trim() || "")
        } else {
          setAddress1("")
          setAddress2("")
        }

        setCity(data.city || "")
        setState(data.state || "")
        setCountry(data.country || "India")

        // Set vehicle specializations if returned from backend
        if (Array.isArray(data.vehicleTypes) && data.vehicleTypes.length > 0) {
          setSelectedVehicles(data.vehicleTypes)
        }

        // Match Country ISO Code
        const matchedCountry = Country.getAllCountries().find(
          (c) => c.name.toLowerCase() === (data.country || "india").toLowerCase()
        )

        if (matchedCountry) {
          setSelectedCountryIso(matchedCountry.isoCode)

          // Match State ISO Code using matched country ISO
          if (data.state) {
            const matchedState = State.getStatesOfCountry(matchedCountry.isoCode).find(
              (s) => s.name.toLowerCase() === data.state.toLowerCase()
            )
            if (matchedState) {
              setSelectedStateIso(matchedState.isoCode)
            }
          }
        }
      }
    } catch {
      console.error("[GarageProfile] Failed to load garage profile.")
      Alert.alert(
        t("common.errorTitle"),
        t("common.somethingWentWrong")
      )
    } finally {
      setFetching(false)
    }
  }

  const clearError = (field: string) => {
    if (errors[field]) {
      setErrors((prev) => {
        const updated = { ...prev }
        delete updated[field]
        return updated
      })
    }
  }

  const toggleVehicleType = (type: string) => {
    if (selectedVehicles.includes(type)) {
      if (selectedVehicles.length > 1) {
        setSelectedVehicles(selectedVehicles.filter((v) => v !== type))
      } else {
        Alert.alert(
          t("staticUI.common.noticeTitle"),
          t("garageProfile.alerts.selectAtLeastOneVehicle")
        )
      }
    } else {
      setSelectedVehicles([...selectedVehicles, type])
    }
    clearError("vehicleTypes")
  }

  const handleUpdateProfile = async () => {
    const newErrors: { [key: string]: string } = {}

    if (!ownerName.trim()) {
      newErrors.ownerName = t("register.validation.ownerNameReq")
    } else if (ownerName.trim().length > 50) {
      newErrors.ownerName = t("staticUI.common.maxLength").replace("{count}", "50")
    }

    if (!phone.trim()) {
      newErrors.phone = t("register.validation.phoneReq")
    } else if (!/^[6-9]\d{9}$/.test(phone.trim())) {
      newErrors.phone = t("register.validation.phoneValid")
    }

    if (!garageName.trim()) {
      newErrors.garageName = t("register.validation.garageNameReq")
    } else if (garageName.trim().length > 50) {
      newErrors.garageName = t("staticUI.common.maxLength").replace("{count}", "50")
    }

    if (!address1.trim()) {
      newErrors.address1 = t("register.validation.addressReq")
    }

    if (!country.trim()) {
      newErrors.country = t("garageProfile.validation.countryReq")
    }

    if (!state.trim()) {
      newErrors.state = t("garageProfile.validation.stateReq")
    }

    if (!city.trim()) {
      newErrors.city = t("garageProfile.validation.cityReq")
    } else if (city.trim().length > 100) {
      newErrors.city = t("staticUI.common.maxLength").replace("{count}", "100")
    }

    if (state.trim().length > 100) {
      newErrors.state = t("staticUI.common.maxLength").replace("{count}", "100")
    }

    if (pincode.trim().length !== 6 || !/^\d{6}$/.test(pincode.trim())) {
      newErrors.pincode = t("garageProfile.validation.pincodeValid")
    }

    if (
      email.trim() &&
      (email.trim().length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
    ) {
      newErrors.email = t("staticUI.common.invalidEmail")
    }

    if (
      gstNumber.trim() &&
      !/^[0-9]{2}[A-Za-z]{5}[0-9]{4}[A-Za-z][1-9A-Za-z]Z[0-9A-Za-z]$/.test(
        gstNumber.trim()
      )
    ) {
      newErrors.gstNumber = t("gstConfig.validation.gstNumberInvalid")
    }

    if (
      `${address1.trim()}${address2.trim() ? `, ${address2.trim()}` : ""}`.length >
      120
    ) {
      newErrors.address1 = t("staticUI.common.maxLength").replace("{count}", "120")
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors)
      scrollViewRef.current?.scrollTo({ y: 0, animated: true })
      return
    }

    setErrors({})

    try {
      setLoading(true)

      const payload = {
        garageName,
        ownerName,
        phone,
        city,
        state,
        country,
        pincode,
        address: address1 + (address2 ? `, ${address2}` : ""),
        vehicleTypes: selectedVehicles,
        gstNumber,
        email
      }

      const response = await updateGarageProfile(payload)

      if (response?.success !== false) {
        Alert.alert(
          t("common.successTitle"),
          t("garageProfile.successMsg")
        )
      }
    } catch (error: any) {
      Alert.alert(
        t("garageProfile.alerts.updateFailed"),
        error?.response?.data?.message || t("common.somethingWentWrong")
      )
    } finally {
      setLoading(false)
    }
  }

  // Filtered lists for location lookups
  const allCountries = Country.getAllCountries()
  const allStates = selectedCountryIso ? State.getStatesOfCountry(selectedCountryIso) : []
  const allCities = (selectedCountryIso && selectedStateIso) ? City.getCitiesOfState(selectedCountryIso, selectedStateIso) : []

  const filteredCountries = allCountries.filter(c => c.name.toLowerCase().includes(searchQuery.toLowerCase()))
  const filteredStates = allStates.filter(s => s.name.toLowerCase().includes(searchQuery.toLowerCase()))
  const filteredCities = allCities.filter(c => c.name.toLowerCase().includes(searchQuery.toLowerCase()))

  if (fetching) {
    return (
      <View style={[styles.container, { justifyContent: "center", alignItems: "center" }]}>
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    )
  }

  return (
    <ScrollView
      ref={scrollViewRef}
      style={styles.container}
      showsVerticalScrollIndicator={false}
    >
      {/* HEADER BAR */}
      <View style={styles.headerBar}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
        >
          <Feather name="arrow-left" size={24} color="#111827" />
        </TouchableOpacity>
        <View style={styles.headerTextContainer}>
          <Text style={styles.heading}>{t("garageProfile.title") }</Text>
          <Text style={styles.subHeading}>
            {t("garageProfile.subtitle") }
          </Text>
        </View>
      </View>

      {/* SECTION 1: OWNER PROFILE */}
      <View style={styles.cardContainer}>
        <Text style={styles.sectionTitle}>{t("register.ownerProfile") }</Text>

        <View style={styles.inputWrapper}>
          <Text style={styles.label}>
            {t("register.placeholders.ownerName") } <Text style={styles.requiredStar}>*</Text>
          </Text>
          <TextInput
            value={ownerName}
            onChangeText={(val) => {
              setOwnerName(val)
              clearError("ownerName")
            }}
            style={[styles.input, errors.ownerName ? styles.inputError : null]}
          />
          {errors.ownerName ? <Text style={styles.errorText}>{errors.ownerName}</Text> : null}
        </View>

        <View style={styles.inputWrapper}>
          <Text style={styles.label}>
            {t("register.placeholders.mobile") } <Text style={styles.requiredStar}>*</Text>
          </Text>
          <TextInput
            value={phone}
            onChangeText={(val) => {
              const cleaned = val.replace(/[^0-9]/g, "")
              setPhone(cleaned)
              clearError("phone")
            }}
            keyboardType="phone-pad"
            maxLength={10}
            style={[styles.input, errors.phone ? styles.inputError : null]}
          />
          {errors.phone ? <Text style={styles.errorText}>{errors.phone}</Text> : null}
        </View>
      </View>

      {/* SECTION 2: GARAGE DETAILS */}
      <View style={styles.cardContainer}>
        <Text style={styles.sectionTitle}>{t("register.garageDetails") }</Text>

        <View style={styles.inputWrapper}>
          <Text style={styles.label}>
            {t("register.placeholders.garageName") } <Text style={styles.requiredStar}>*</Text>
          </Text>
          <TextInput
            value={garageName}
            maxLength={50}
            onChangeText={(val) => {
              setGarageName(val)
              clearError("garageName")
            }}
            style={[styles.input, errors.garageName ? styles.inputError : null]}
          />
          {errors.garageName ? <Text style={styles.errorText}>{errors.garageName}</Text> : null}
        </View>

        <View style={styles.inputWrapper}>
          <Text style={styles.label}>{t("register.placeholders.gstNumber") }</Text>
          <TextInput
            value={gstNumber}
            onChangeText={setGstNumber}
            maxLength={15}
            style={[styles.input, errors.gstNumber ? styles.inputError : null]}
          />
          {errors.gstNumber ? <Text style={styles.errorText}>{errors.gstNumber}</Text> : null}
        </View>

        <View style={styles.inputWrapper}>
          <Text style={styles.label}>{t("register.placeholders.email") }</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            maxLength={254}
            style={[styles.input, errors.email ? styles.inputError : null]}
          />
          {errors.email ? <Text style={styles.errorText}>{errors.email}</Text> : null}
        </View>
      </View>

      {/* SECTION 3: ADDRESS & LOCATION */}
      <View style={styles.cardContainer}>
        <Text style={styles.sectionTitle}>{t("register.address") }</Text>

        <View style={styles.inputWrapper}>
          <Text style={styles.label}>
            {t("register.placeholders.address1") } <Text style={styles.requiredStar}>*</Text>
          </Text>
          <TextInput
            value={address1}
            onChangeText={(val) => {
              setAddress1(val)
              clearError("address1")
            }}
            style={[styles.input, errors.address1 ? styles.inputError : null]}
          />
          {errors.address1 ? <Text style={styles.errorText}>{errors.address1}</Text> : null}
        </View>

        <View style={styles.inputWrapper}>
          <Text style={styles.label}>{t("register.placeholders.address2") }</Text>
          <TextInput
            value={address2}
            onChangeText={setAddress2}
            style={styles.input}
          />
        </View>

        {/* COUNTRY FIELD */}
        <View style={styles.inputWrapper}>
          <Text style={styles.label}>{t("register.placeholders.country")} <Text style={styles.requiredStar}>*</Text></Text>
          <TouchableOpacity
            style={styles.dropdownToggle}
            onPress={() => {
              setActiveDropdown(activeDropdown === "country" ? null : "country")
              setSearchQuery("")
            }}
          >
            <Text style={styles.dropdownToggleText}>{country || t("register.placeholders.country")}</Text>
            <Ionicons name={activeDropdown === "country" ? "chevron-up" : "chevron-down"} size={18} color="#6B7280" />
          </TouchableOpacity>

          {activeDropdown === "country" && (
            <View style={styles.inlineDropdownContainer}>
              <TextInput
                style={styles.dropdownSearchInput}
                placeholder={t("garageProfile.placeholders.searchCountry")}
                placeholderTextColor="#9CA3AF"
                value={searchQuery}
                onChangeText={setSearchQuery}
                autoFocus
              />
              <ScrollView style={styles.dropdownListScroll} nestedScrollEnabled={true}>
                {filteredCountries.map((item) => (
                  <TouchableOpacity
                    key={item.isoCode}
                    style={styles.dropdownItem}
                    onPress={() => {
                      setSelectedCountryIso(item.isoCode)
                      setCountry(item.name)
                      setSelectedStateIso("")
                      setState("")
                      setCity("")
                      setActiveDropdown(null)
                      clearError("country")
                    }}
                  >
                    <Text style={[styles.dropdownItemText, country === item.name && styles.dropdownItemTextSelected]}>
                      {item.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}
        </View>

        {/* STATE FIELD */}
        <View style={styles.inputWrapper}>
          <Text style={styles.label}>{t("register.placeholders.state")} <Text style={styles.requiredStar}>*</Text></Text>
          <TouchableOpacity
            style={[styles.dropdownToggle, errors.state ? styles.inputError : null]}
            onPress={() => {
              setActiveDropdown(activeDropdown === "state" ? null : "state")
              setSearchQuery("")
            }}
          >
            <Text style={[styles.dropdownToggleText, !state && { color: "#9CA3AF" }]}>
              {state || t("register.placeholders.state")}
            </Text>
            <Ionicons name={activeDropdown === "state" ? "chevron-up" : "chevron-down"} size={18} color="#6B7280" />
          </TouchableOpacity>
          {errors.state ? <Text style={styles.errorText}>{errors.state}</Text> : null}

          {activeDropdown === "state" && (
            <View style={styles.inlineDropdownContainer}>
              <TextInput
                style={styles.dropdownSearchInput}
                placeholder={t("garageProfile.placeholders.searchState")}
                placeholderTextColor="#9CA3AF"
                value={searchQuery}
                onChangeText={setSearchQuery}
                autoFocus
              />
              <ScrollView style={styles.dropdownListScroll} nestedScrollEnabled={true}>
                {filteredStates.map((item) => (
                  <TouchableOpacity
                    key={item.isoCode}
                    style={styles.dropdownItem}
                    onPress={() => {
                      setSelectedStateIso(item.isoCode)
                      setState(item.name)
                      setCity("")
                      setActiveDropdown(null)
                      clearError("state")
                    }}
                  >
                    <Text style={[styles.dropdownItemText, state === item.name && styles.dropdownItemTextSelected]}>
                      {item.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}
        </View>

        {/* CITY FIELD */}
        <View style={styles.inputWrapper}>
          <Text style={styles.label}>{t("register.placeholders.city")} <Text style={styles.requiredStar}>*</Text></Text>
          <TouchableOpacity
            style={[styles.dropdownToggle, errors.city ? styles.inputError : null]}
            onPress={() => {
              setActiveDropdown(activeDropdown === "city" ? null : "city")
              setSearchQuery("")
            }}
          >
            <Text style={[styles.dropdownToggleText, !city && { color: "#9CA3AF" }]}>
              {city || t("register.placeholders.city")}
            </Text>
            <Ionicons name={activeDropdown === "city" ? "chevron-up" : "chevron-down"} size={18} color="#6B7280" />
          </TouchableOpacity>
          {errors.city ? <Text style={styles.errorText}>{errors.city}</Text> : null}

          {activeDropdown === "city" && (
            <View style={styles.inlineDropdownContainer}>
              <TextInput
                style={styles.dropdownSearchInput}
                placeholder={t("garageProfile.placeholders.searchCity")}
                placeholderTextColor="#9CA3AF"
                value={searchQuery}
                onChangeText={setSearchQuery}
                autoFocus
              />
              <ScrollView style={styles.dropdownListScroll} nestedScrollEnabled={true}>
                {filteredCities.map((item) => (
                  <TouchableOpacity
                    key={item.name}
                    style={styles.dropdownItem}
                    onPress={() => {
                      setCity(item.name)
                      setActiveDropdown(null)
                      clearError("city")
                    }}
                  >
                    <Text style={[styles.dropdownItemText, city === item.name && styles.dropdownItemTextSelected]}>
                      {item.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}
        </View>

        <View style={styles.inputWrapper}>
          <Text style={styles.label}>{t("register.placeholders.pincode") }</Text>
          <TextInput
            value={pincode}
            onChangeText={(value) => {
              setPincode(value.replace(/[^0-9]/g, ""))
              clearError("pincode")
            }}
            keyboardType="numeric"
            maxLength={6}
            style={[styles.input, errors.pincode ? styles.inputError : null]}
          />
          {errors.pincode ? <Text style={styles.errorText}>{errors.pincode}</Text> : null}
        </View>
      </View>

      {/* SECTION 4: VEHICLE SPECIALIZATION */}
      <View style={styles.cardContainer}>
        <Text style={styles.sectionTitle}>{t("register.vehicleTypes") }</Text>

        <View style={styles.vehicleRow}>
          {VEHICLE_SPECIALIZATIONS.map((item) => {
            const isSelected = selectedVehicles.includes(item.id)
            return (
              <TouchableOpacity
                key={item.id}
                style={[styles.vehicleChip, isSelected && styles.vehicleChipSelected]}
                onPress={() => toggleVehicleType(item.id)}
                activeOpacity={0.7}
              >
                <Ionicons
                  name={isSelected ? "checkbox" : "square-outline"}
                  size={16}
                  color={isSelected ? "#2563EB" : "#6B7280"}
                  style={{ marginRight: 6 }}
                />
                <Text style={[styles.vehicleText, isSelected && styles.vehicleTextSelected]}>
                  {t(item.labelKey)}
                </Text>
              </TouchableOpacity>
            )
          })}
        </View>

        <TouchableOpacity style={styles.logoButton} activeOpacity={0.7}>
          <Text style={styles.logoButtonText}>{t("register.uploadLogo") }</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        style={styles.button}
        onPress={handleUpdateProfile}
        disabled={loading}
        activeOpacity={0.8}
      >
        {loading ? (
          <ActivityIndicator color="white" />
        ) : (
          <Text style={styles.buttonText}>{t("garageProfile.saveBtn") }</Text>
        )}
      </TouchableOpacity>

      <View style={{ height: 40 }} />
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F3F4F6",
    paddingHorizontal: 16,
    paddingTop: 10
  },
  headerBar: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
    marginTop: 10,
    zIndex: 50,
    elevation: 5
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
    borderColor: "#E5E7EB"
  },
  headerTextContainer: {
    flex: 1
  },
  heading: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#111827"
  },
  subHeading: {
    color: "#6B7280",
    fontSize: 12,
    marginTop: 2
  },
  cardContainer: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
    paddingBottom: 8
  },
  inputWrapper: {
    marginBottom: 14,
    position: "relative"
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 6
  },
  requiredStar: {
    color: "#EF4444"
  },
  input: {
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: "#111827"
  },
  dropdownToggle: {
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center"
  },
  dropdownToggleText: {
    fontSize: 14,
    color: "#111827"
  },
  inlineDropdownContainer: {
    marginTop: 6,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    padding: 8,
    maxHeight: 220,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    zIndex: 99
  },
  dropdownSearchInput: {
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    color: "#111827",
    marginBottom: 6
  },
  dropdownListScroll: {
    maxHeight: 150
  },
  dropdownItem: {
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9"
  },
  dropdownItemText: {
    fontSize: 13,
    color: "#374151"
  },
  dropdownItemTextSelected: {
    color: "#2563EB",
    fontWeight: "600"
  },
  inputError: {
    borderColor: "#EF4444",
    backgroundColor: "#FEF2F2"
  },
  errorText: {
    color: "#DC2626",
    fontSize: 11,
    fontWeight: "500",
    marginTop: 4,
    marginLeft: 2
  },
  vehicleRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginBottom: 16
  },
  vehicleChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F3F4F6",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginRight: 8,
    marginBottom: 8
  },
  vehicleChipSelected: {
    backgroundColor: "#EFF6FF",
    borderColor: "#2563EB"
  },
  vehicleText: {
    color: "#4B5563",
    fontSize: 13,
    fontWeight: "500"
  },
  vehicleTextSelected: {
    color: "#2563EB",
    fontWeight: "600"
  },
  logoButton: {
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#CBD5E1",
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
    backgroundColor: "#F8FAFC"
  },
  logoButtonText: {
    color: "#2563EB",
    fontWeight: "600",
    fontSize: 14
  },
  button: {
    backgroundColor: "#2563EB",
    padding: 16,
    borderRadius: 14,
    alignItems: "center",
    shadowColor: "#2563EB",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3
  },
  buttonText: {
    color: "white",
    fontWeight: "700",
    fontSize: 16
  }
})