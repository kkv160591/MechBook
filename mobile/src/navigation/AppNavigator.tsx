import {
  createNativeStackNavigator
} from "@react-navigation/native-stack"
import { Platform } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import LoginScreen from "../screens/auth/LoginScreen"
import RegisterScreen from "../screens/auth/RegisterScreen"
import ForgotPinScreen from "../screens/auth/ForgotPinScreen"
import VerifyPinOtpScreen from "../screens/auth/VerifyPinOtpScreen"
import ResetPinScreen from "../screens/auth/ResetPinScreen"

import BottomTabs from "./BottomTabs"
import ReportsScreen from "../screens/reports/ReportsScreen"

import CreateJobScreen from "../screens/jobs/AddJobScreen"
import EditJobScreen from "../screens/jobs/EditJobScreen"
import JobsScreen from "../screens/jobs/JobsScreen"
import JobDetailScreen from "../screens/jobs/JobDetailScreen"

import InvoiceScreen from "../screens/invoices/InvoiceScreen"

import CustomerDetailScreen from "../screens/customers/CustomerDetailScreen"
import AddCustomerScreen from "../screens/customers/AddCustomerScreen"
// import EditCustomerScreen from "../screens/customers/EditCustomerScreen"

import InventoryScreen from "../screens/inventory/InventoryScreen"
import PartDetailsScreen from "../screens/inventory/PartDetailsScreen"
import AddEditPartScreen from "../screens/inventory/AddEditPartScreen"

import SettingsScreen from "../screens/settings/SettingsScreen"
import HelpScreen from "../screens/settings/HelpScreen"
import GarageProfileScreen from "../screens/settings/GarageProfileScreen"
import WorkersScreen from "../screens/settings/WorkersScreen"
import WorkerDetailsScreen from "../screens/settings/WorkerDetailsScreen"
import AddWorkerScreen from "../screens/settings/AddWorkerScreen"
import LoginHistoryScreen from "../screens/settings/LoginHistoryScreen"
import ServiceTypesScreen from "../screens/settings/ServiceTypesScreen"
import AddServiceTypeScreen from "../screens/settings/AddServiceTypeScreen"
import EditServiceTypeScreen from "../screens/settings/EditServiceTypeScreen"
import GSTConfigScreen from "../screens/settings/GSTConfigScreen"
import InvoiceSettingsScreen from "../screens/settings/InvoiceSettingsScreen"
import NotificationSettingsScreen from "../screens/settings/NotificationSettingsScreen"
import BackupScreen from "../screens/settings/BackupScreen"
import PlanUsageScreen from "../screens/settings/PlanUsageScreen"
import LanguageScreen from "../screens/settings/LanguageScreen"
import NotificationScreen from "../screens/notifications/NotificationScreen"

import { RootStackParamList } from "../types/navigation"

import { useAuth } from "../context/AuthContext"
import { useTranslation } from "../context/LanguageContext"
import EditCustomerScreen from "../screens/customers/EditCustomerScreen"

const Stack =
  createNativeStackNavigator<RootStackParamList>()

export default function AppNavigator() {

  const {
    user,
    loading
  } = useAuth()

  const insets = useSafeAreaInsets()
  const { t } = useTranslation()

  const safeScreenOptions = {
    headerShown: false,
    contentStyle: {
      paddingTop: Platform.OS === "android" ? insets.top : 0,
    },
  }

  if (loading) {
    return null
  }

  /*
   * AUTH STACK
   */

  if (!user) {

    return (

      <Stack.Navigator
        key="logged-out"
        screenOptions={safeScreenOptions}
      >

        <Stack.Screen
          name="Login"
          component={LoginScreen}
        />

        <Stack.Screen
          name="Register"
          component={RegisterScreen}
        />

        <Stack.Screen
          name="ForgotPin"
          component={ForgotPinScreen}
        />

        <Stack.Screen
          name="VerifyPinOtp"
          component={VerifyPinOtpScreen}
        />

        <Stack.Screen
          name="ResetPin"
          component={ResetPinScreen}
        />

      </Stack.Navigator>

    )

  }

  /*
   * AUTHENTICATED STACK
   */

  return (

    <Stack.Navigator
      key="logged-in"
      screenOptions={safeScreenOptions}
    >

      <Stack.Screen
        name="Dashboard"
        component={BottomTabs}
      />

      <Stack.Screen
        name="Reports"
        component={ReportsScreen}
      />

      <Stack.Screen
        name="CreateJob"
        component={CreateJobScreen}
        options={{
          headerShown: true,
          title: t("jobs.createJob"),
          contentStyle: { paddingTop: 0 },
        }}
      />

      <Stack.Screen
        name="EditJobScreen"
        component={EditJobScreen}
        options={{
          headerShown: true,
          title: t("jobs.editJobTitle"),
          contentStyle: { paddingTop: 0 },
        }}
      />

      <Stack.Screen
        name="Jobs"
        component={JobsScreen}
      />

      <Stack.Screen
        name="JobDetail"
        component={JobDetailScreen}
      />

      <Stack.Screen
        name="Invoice"
        component={InvoiceScreen}
      />

      <Stack.Screen
        name="CustomerDetail"
        component={CustomerDetailScreen}
      />

      <Stack.Screen
        name="AddCustomer"
        component={AddCustomerScreen}
      />

      <Stack.Screen
        name="EditCustomer"
        component={EditCustomerScreen}
      />

      <Stack.Screen
        name="Inventory"
        component={InventoryScreen}
      />

      <Stack.Screen
        name="PartDetails"
        component={PartDetailsScreen}
      />

      <Stack.Screen
        name="AddEditPart"
        component={AddEditPartScreen}
      />

      {/* SETTINGS */}

      <Stack.Screen
        name="Settings"
        component={SettingsScreen}
      />

      <Stack.Screen
        name="Help"
        component={HelpScreen}
      />

      <Stack.Screen
        name="GarageProfile"
        component={GarageProfileScreen}
      />

      <Stack.Screen
        name="Workers"
        component={WorkersScreen}
      />

      <Stack.Screen
        name="WorkerDetails"
        component={WorkerDetailsScreen}
      />

      <Stack.Screen
        name="LoginHistory"
        component={LoginHistoryScreen}
      />

      <Stack.Screen
        name="AddWorker"
        component={AddWorkerScreen}
      />

      <Stack.Screen
        name="ServiceTypes"
        component={ServiceTypesScreen}
      />

      <Stack.Screen
        name="AddServiceType"
        component={AddServiceTypeScreen}
      />

      <Stack.Screen
        name="EditServiceType"
        component={EditServiceTypeScreen}
      />

      <Stack.Screen
        name="Notifications"
        component={NotificationScreen}
        options={{
          headerShown: false,
        }}
      />

      <Stack.Screen
        name="GSTConfig"
        component={GSTConfigScreen}
      />

      <Stack.Screen
        name="InvoiceSettings"
        component={InvoiceSettingsScreen}
      />

      <Stack.Screen
        name="NotificationSettings"
        component={NotificationSettingsScreen}
      />

      <Stack.Screen
        name="Backup"
        component={BackupScreen}
      />

      <Stack.Screen
        name="Language"
        component={LanguageScreen}
      />

      <Stack.Screen
        name="PlanUsage"
        component={PlanUsageScreen}
        options={{
          headerShown: true,
          title: t("staticUI.settings.subscriptionBilling"),
          contentStyle: { paddingTop: 0 },
        }}
      />

    </Stack.Navigator>

  )

}