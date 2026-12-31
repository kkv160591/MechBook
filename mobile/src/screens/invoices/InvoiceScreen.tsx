// InvoiceScreen.tsx

import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  SafeAreaView,
  Alert,
  Platform,
} from "react-native"

import {
  Feather,
  Ionicons,
  MaterialCommunityIcons,
} from "@expo/vector-icons"

import { useEffect, useMemo, useState } from "react"
import { useRoute } from "@react-navigation/native"

import * as Print from "expo-print"
import * as Sharing from "expo-sharing"

import { getJobById } from "../../services/jobService"
import { getGarageProfile } from "../../services/garageService"
import { getWorkers } from "../../services/workerService"
import {
  getGSTSettings,
  getInvoiceSettings,
} from "../../services/settingsService"

import { useTranslation } from "../../context/LanguageContext"
import { localizeStoredValue } from "../../utils/localizeStoredValue"

// -----------------------------------------------------------------------------
// DEFAULT SETTINGS
// -----------------------------------------------------------------------------
// Invoice settings are OPTIONAL.
// A user should be able to generate/view an invoice even if they never saved
// invoice settings.
//
// These defaults apply only when the settings endpoints return no saved value.
// -----------------------------------------------------------------------------

const DEFAULT_INVOICE_SETTINGS = {
  showGarageLogo: true,
  showGarageAddress: true,
  showGSTNumber: true,
  showCustomerAddress: true,
  showVehicleDetails: true,

  footerNote: "",

  defaultLaborCost: 0,
  defaultDiscount: 0,
  defaultDiscountType: "percentage",
}

const getDefaultInvoiceSettings = (
  t: (key: string) => string
) => ({
  ...DEFAULT_INVOICE_SETTINGS,
  defaultWarranty: t("staticUI.invoice.defaultWarranty"),
  terms: t("staticUI.invoice.defaultTerms"),
})

const DEFAULT_GST_SETTINGS = {
  enabled: false,
  defaultRate: 0,
  gstNumber: "",
}

export default function InvoiceScreen({ navigation }: any) {
  const { t } = useTranslation()
  const route = useRoute<any>()

  const { jobId } = route.params || {}

  // ---------------------------------------------------------------------------
  // STATE
  // ---------------------------------------------------------------------------

  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)

  const [job, setJob] = useState<any>(null)
  const [garage, setGarage] = useState<any>(null)

  // IMPORTANT:
  // Settings always start with safe defaults.
  const [gstSettings, setGSTSettings] = useState<any>(
    DEFAULT_GST_SETTINGS
  )

  const [invoiceSettings, setInvoiceSettings] = useState<any>(
    () => getDefaultInvoiceSettings(t)
  )

  const [workers, setWorkers] = useState<any[]>([])

  // ---------------------------------------------------------------------------
  // LOAD DATA
  // ---------------------------------------------------------------------------

  useEffect(() => {
    if (!jobId) {
      setLoadFailed(true)
      setLoading(false)
      return
    }

    loadAll()
  }, [jobId])

  const loadAll = async () => {
    try {
      setLoading(true)
      setLoadFailed(false)

      // -----------------------------------------------------------------------
      // REQUIRED DATA
      // -----------------------------------------------------------------------
      // These are required for displaying the invoice.
      //
      // If one of these fails, the invoice cannot properly be displayed.
      // -----------------------------------------------------------------------

      const [jobResult, garageResult, workersResult] =
        await Promise.all([
          getJobById(jobId),
          getGarageProfile(),
          getWorkers(),
        ])

      // -----------------------------------------------------------------------
      // JOB
      // -----------------------------------------------------------------------

      const loadedJob =
        jobResult?.job ||
        jobResult?.data?.job ||
        jobResult?.data ||
        null

      // -----------------------------------------------------------------------
      // GARAGE
      // -----------------------------------------------------------------------

      const loadedGarage =
        garageResult?.garage ||
        garageResult?.data?.garage ||
        garageResult?.data ||
        null

      if (!loadedJob || !loadedGarage) {
        throw new Error("Required invoice data is missing")
      }

      // -----------------------------------------------------------------------
      // WORKERS
      // -----------------------------------------------------------------------

      setWorkers(
        workersResult?.workers ||
          workersResult?.data?.workers ||
          []
      )

      setJob(loadedJob)
      setGarage(loadedGarage)

      // -----------------------------------------------------------------------
      // OPTIONAL GST SETTINGS
      // -----------------------------------------------------------------------
      // Missing GST settings MUST NOT stop the invoice from loading.
      // -----------------------------------------------------------------------

      const gstResponse = await getGSTSettings()

      const loadedGST =
        gstResponse?.settings ||
        gstResponse?.gstSettings ||
        gstResponse?.data?.settings ||
        gstResponse?.data ||
        gstResponse

      setGSTSettings({
        ...DEFAULT_GST_SETTINGS,
        ...(loadedGST || {}),
      })

      // -----------------------------------------------------------------------
      // OPTIONAL INVOICE SETTINGS
      // -----------------------------------------------------------------------
      // Missing invoice settings MUST NOT stop the invoice from loading.
      // -----------------------------------------------------------------------

      const invoiceResponse =
        await getInvoiceSettings()

      const loadedInvoice =
        invoiceResponse?.settings ||
        invoiceResponse?.invoiceSettings ||
        invoiceResponse?.data?.settings ||
        invoiceResponse?.data ||
        invoiceResponse

      setInvoiceSettings({
        ...getDefaultInvoiceSettings(t),
        ...(loadedInvoice || {}),
      })
    } catch (error: any) {
      console.error("[Invoice] Failed to load invoice data.")
      setLoadFailed(true)
      setJob(null)
      setGarage(null)
    } finally {
      setLoading(false)
    }
  }

  // ---------------------------------------------------------------------------
  // ASSIGNED WORKER
  // ---------------------------------------------------------------------------

  const assignedWorker = useMemo(() => {
    if (!job?.workerId || !workers.length) {
      return null
    }

    return workers.find(
      (worker: any) =>
        String(worker.workerId) ===
        String(job.workerId)
    )
  }, [job, workers])

  // ---------------------------------------------------------------------------
  // SERVICES TOTAL
  // ---------------------------------------------------------------------------

  const servicesTotal = useMemo(() => {
    if (!Array.isArray(job?.services)) {
      return 0
    }

    return job.services.reduce(
      (sum: number, item: any) => {
        const quantity = Number(
          item.quantity ?? 1
        )

        const estimatedPrice = Number(
          item.estimatedPrice ?? 0
        )

        const actualPrice =
          item.actualPrice !== undefined &&
          item.actualPrice !== null &&
          item.actualPrice !== ""
            ? Number(item.actualPrice)
            : estimatedPrice

        return (
          sum +
          quantity *
            (Number.isFinite(actualPrice)
              ? actualPrice
              : 0)
        )
      },
      0
    )
  }, [job])

  // ---------------------------------------------------------------------------
  // PARTS TOTAL
  // ---------------------------------------------------------------------------
  //
  // Supports:
  //
  // actualUnitPrice
  // estimatedUnitPrice
  // unitPrice
  // sellingPrice
  // price
  //
  // This is important because your inventory response is now:
  //
  // {
  //   sellingPrice: 500,
  //   buyingPrice: 300,
  //   name: "Wiper",
  //   stock: 100
  // }
  //
  // The invoice should use SELLING PRICE, not BUYING PRICE.
  // ---------------------------------------------------------------------------

  const partsTotal = useMemo(() => {
    if (!Array.isArray(job?.parts)) {
      return 0
    }

    return job.parts.reduce(
      (sum: number, item: any) => {
        const quantity = Number(
          item.quantity ?? 1
        )

        // If the job already saved a total price,
        // use that exact saved value.
        if (
          item.totalPrice !== undefined &&
          item.totalPrice !== null &&
          item.totalPrice !== ""
        ) {
          const savedTotal = Number(
            item.totalPrice
          )

          return (
            sum +
            (Number.isFinite(savedTotal)
              ? savedTotal
              : 0)
          )
        }

        // Otherwise determine the unit price.
        const unitPrice = Number(
          item.actualUnitPrice ??
            item.estimatedUnitPrice ??
            item.unitPrice ??
            item.sellingPrice ??
            item.price ??
            0
        )

        const safeUnitPrice =
          Number.isFinite(unitPrice)
            ? unitPrice
            : 0

        return (
          sum +
          quantity *
            safeUnitPrice
        )
      },
      0
    )
  }, [job])

  // ---------------------------------------------------------------------------
  // LABOR FEE
  // ---------------------------------------------------------------------------
  //
  // Current job value has priority.
  // Invoice setting is only a fallback.
  // ---------------------------------------------------------------------------

  const laborFee = useMemo(() => {
    if (
      job?.laborCost !== undefined &&
      job?.laborCost !== null &&
      job?.laborCost !== ""
    ) {
      const value = Number(
        job.laborCost
      )

      return Number.isFinite(value)
        ? value
        : 0
    }

    return Number(
      invoiceSettings?.defaultLaborCost || 0
    )
  }, [
    job?.laborCost,
    invoiceSettings?.defaultLaborCost,
  ])

  // ---------------------------------------------------------------------------
  // SUBTOTAL
  // ---------------------------------------------------------------------------

  const subTotal = useMemo(() => {
    return (
      servicesTotal +
      partsTotal +
      laborFee
    )
  }, [
    servicesTotal,
    partsTotal,
    laborFee,
  ])

  // ---------------------------------------------------------------------------
  // DISCOUNT TYPE
  // ---------------------------------------------------------------------------

  const discountType =
    job?.discountType ||
    invoiceSettings?.defaultDiscountType ||
    "percentage"

  // ---------------------------------------------------------------------------
  // DISCOUNT VALUE
  // ---------------------------------------------------------------------------

  const rawDiscountValue = useMemo(() => {
    if (
      job?.discount !== undefined &&
      job?.discount !== null &&
      job?.discount !== ""
    ) {
      const value = Number(
        job.discount
      )

      return Number.isFinite(value)
        ? value
        : 0
    }

    return Number(
      invoiceSettings?.defaultDiscount || 0
    )
  }, [
    job?.discount,
    invoiceSettings?.defaultDiscount,
  ])

  // ---------------------------------------------------------------------------
  // DISCOUNT AMOUNT
  // ---------------------------------------------------------------------------

  const discountAmount = useMemo(() => {
    if (discountType === "percentage") {
      const percentage = Math.min(
        Math.max(rawDiscountValue, 0),
        100
      )

      return (
        (subTotal * percentage) /
        100
      )
    }

    return Math.min(
      Math.max(rawDiscountValue, 0),
      subTotal
    )
  }, [
    subTotal,
    discountType,
    rawDiscountValue,
  ])

  // ---------------------------------------------------------------------------
  // TAXABLE AMOUNT
  // ---------------------------------------------------------------------------

  const taxableAmount = useMemo(() => {
    return Math.max(
      0,
      subTotal - discountAmount
    )
  }, [
    subTotal,
    discountAmount,
  ])

  // ---------------------------------------------------------------------------
  // GST
  // ---------------------------------------------------------------------------

  const gstEnabled = Boolean(
    gstSettings?.enabled
  )

  const gstPercent = gstEnabled
    ? Number(
        gstSettings?.defaultRate || 0
      )
    : 0

  const gstAmount = useMemo(() => {
    return (
      (taxableAmount *
        gstPercent) /
      100
    )
  }, [
    taxableAmount,
    gstPercent,
  ])

  // ---------------------------------------------------------------------------
  // GRAND TOTAL
  // ---------------------------------------------------------------------------

  const rawGrandTotal = useMemo(() => {
    return (
      taxableAmount +
      gstAmount
    )
  }, [
    taxableAmount,
    gstAmount,
  ])

  const grandTotal = useMemo(() => {
    return Math.round(
      rawGrandTotal
    )
  }, [rawGrandTotal])

  const roundOff =
    grandTotal -
    rawGrandTotal

  // ---------------------------------------------------------------------------
  // FORMAT MONEY
  // ---------------------------------------------------------------------------

  const formatMoney = (
    value: number
  ) => {
    const safeValue =
      Number.isFinite(value)
        ? value
        : 0

    return `₹${safeValue.toFixed(2)}`
  }

  // ---------------------------------------------------------------------------
  // ESCAPE HTML
  // ---------------------------------------------------------------------------
  //
  // Prevent customer/service/part names from breaking generated HTML.
  // ---------------------------------------------------------------------------

  const escapeHTML = (
    value: any
  ) => {
    return String(
      value ?? ""
    )
      .replace(
        /&/g,
        "&amp;"
      )
      .replace(
        /</g,
        "&lt;"
      )
      .replace(
        />/g,
        "&gt;"
      )
      .replace(
        /"/g,
        "&quot;"
      )
      .replace(
        /'/g,
        "&#039;"
      )
  }

  // ---------------------------------------------------------------------------
  // GET PART UNIT PRICE
  // ---------------------------------------------------------------------------

  const getPartUnitPrice = (
    part: any
  ) => {
    return Number(
      part.actualUnitPrice ??
        part.estimatedUnitPrice ??
        part.unitPrice ??
        part.sellingPrice ??
        part.price ??
        0
    ) || 0
  }

  // ---------------------------------------------------------------------------
  // GET PART TOTAL
  // ---------------------------------------------------------------------------

  const getPartTotal = (
    part: any
  ) => {
    if (
      part.totalPrice !== undefined &&
      part.totalPrice !== null &&
      part.totalPrice !== ""
    ) {
      return (
        Number(part.totalPrice) ||
        0
      )
    }

    const quantity = Number(
      part.quantity ?? 1
    )

    return (
      quantity *
      getPartUnitPrice(part)
    )
  }

  // ---------------------------------------------------------------------------
  // HTML GENERATOR
  // ---------------------------------------------------------------------------

  const generateHTML = () => {
    const servicesRows = (
      job?.services || []
    )
      .map((service: any) => {
        const qty = Number(
          service.quantity ?? 1
        )

        const estimatedPrice =
          Number(
            service.estimatedPrice ??
              0
          )

        const rate =
          service.actualPrice !==
            undefined &&
          service.actualPrice !==
            null &&
          service.actualPrice !== ""
            ? Number(
                service.actualPrice
              )
            : estimatedPrice

        const safeQty =
          Number.isFinite(qty)
            ? qty
            : 1

        const safeRate =
          Number.isFinite(rate)
            ? rate
            : 0

        const total =
          safeQty *
          safeRate

        return `
          <tr>
            <td>${escapeHTML(
              service.name
            )}</td>

            <td style="text-align:center;">
              ${safeQty}
            </td>

            <td style="text-align:right;">
              ₹${safeRate.toFixed(2)}
            </td>

            <td style="text-align:right;">
              ₹${total.toFixed(2)}
            </td>
          </tr>
        `
      })
      .join("")

    const partsRows = (
      job?.parts || []
    )
      .map((part: any) => {
        const qty = Number(
          part.quantity ?? 1
        )

        const safeQty =
          Number.isFinite(qty)
            ? qty
            : 1

        const rate =
          getPartUnitPrice(part)

        const total =
          getPartTotal(part)

        return `
          <tr>
            <td>${escapeHTML(
              part.name
            )}</td>

            <td style="text-align:center;">
              ${safeQty}
            </td>

            <td style="text-align:right;">
              ₹${rate.toFixed(2)}
            </td>

            <td style="text-align:right;">
              ₹${total.toFixed(2)}
            </td>
          </tr>
        `
      })
      .join("")

    const invoiceId =
      job?._id ||
      job?.jobId ||
      ""

    const invoiceNumber =
      `INV-${String(
        invoiceId
      )
        .slice(0, 8)
        .toUpperCase()}`

    return `
      <html>
        <head>
          <meta
            name="viewport"
            content="width=device-width, initial-scale=1.0"
          />

          <style>
            body {
              font-family: Arial, sans-serif;
              padding: 20px;
              color: #333;
            }

            h1 {
              color: #2563EB;
              margin-bottom: 5px;
            }

            .header {
              display: flex;
              justify-content: space-between;
              border-bottom: 2px solid #2563EB;
              padding-bottom: 10px;
            }

            .section {
              margin-top: 20px;
            }

            .table {
              width: 100%;
              border-collapse: collapse;
              margin-top: 10px;
            }

            .table th,
            .table td {
              border: 1px solid #ddd;
              padding: 8px;
              font-size: 12px;
            }

            .table th {
              background-color: #f2f2f2;
              text-align: left;
            }

            .summary {
              margin-top: 20px;
              width: 50%;
              float: right;
            }

            .summary-row {
              display: flex;
              justify-content: space-between;
              padding: 4px 0;
            }

            .grand-total {
              font-weight: bold;
              font-size: 16px;
              border-top: 2px solid #333;
              padding-top: 8px;
            }
          </style>
        </head>

        <body>

          <div class="header">

            <div>
              <h1>
                ${escapeHTML(
                  garage?.garageName ||
                    t("invoice.title")
                )}
              </h1>

              <p>
                ${escapeHTML(t("invoice.owner"))}:
                ${escapeHTML(
                  garage?.ownerName ||
                    "-"
                )}
                <br/>

                ${escapeHTML(
                  garage?.address ||
                    ""
                )},
                ${escapeHTML(
                  garage?.city ||
                    ""
                )}
              </p>

              <p>
                ${escapeHTML(t("customers.labels.phone"))}:
                ${escapeHTML(
                  garage?.phone ||
                    "-"
                )}
              </p>
            </div>

            <div style="text-align:right;">

              <h2>${escapeHTML(t("invoice.title"))}</h2>

              <p>
                <b>${escapeHTML(t("invoice.number"))}:</b>
                ${invoiceNumber}
              </p>

              <p>
                <b>${escapeHTML(t("invoice.date"))}:</b>
                ${new Date(
                  job?.createdAt ||
                    Date.now()
                ).toLocaleDateString()}
              </p>

            </div>

          </div>

          <div class="section">

            <h3>
              ${escapeHTML(t("invoice.customerDetails"))} &amp;
              ${escapeHTML(t("invoice.vehicleDetails"))}
            </h3>

            <p>
              <b>${escapeHTML(t("customers.title"))}:</b>
              ${escapeHTML(
                job?.customerName
              )}
              (${escapeHTML(
                job?.phone
              )})
            </p>

            <p>
              <b>${escapeHTML(t("invoice.vehicleDetails"))}:</b>
              ${escapeHTML(
                job?.vehicleNumber
              )}
              -
              ${escapeHTML(
                job?.vehicleBrand
              )}
              ${escapeHTML(
                job?.vehicleModel
              )}
            </p>

          </div>

          <div class="section">

            <h3>
              ${escapeHTML(t("invoice.servicesPerformed"))}
            </h3>

            <table class="table">

              <thead>
                <tr>
                  <th>${escapeHTML(t("invoice.service"))}</th>
                  <th style="text-align:center;">
                    ${escapeHTML(t("invoice.qty"))}
                  </th>
                  <th style="text-align:right;">
                    ${escapeHTML(t("invoice.rate"))}
                  </th>
                  <th style="text-align:right;">
                    ${escapeHTML(t("invoice.amount"))}
                  </th>
                </tr>
              </thead>

              <tbody>
                ${
                  servicesRows ||
                  `
                  <tr>
                    <td colspan="4">
                      ${escapeHTML(t("jobs.noServicesAdded"))}
                    </td>
                  </tr>
                  `
                }
              </tbody>

            </table>

          </div>

          <div class="section">

            <h3>
              ${escapeHTML(t("invoice.partsSupplied"))}
            </h3>

            <table class="table">

              <thead>
                <tr>
                  <th>${escapeHTML(t("invoice.part"))}</th>
                  <th style="text-align:center;">
                    ${escapeHTML(t("invoice.qty"))}
                  </th>
                  <th style="text-align:right;">
                    ${escapeHTML(t("invoice.rate"))}
                  </th>
                  <th style="text-align:right;">
                    ${escapeHTML(t("invoice.amount"))}
                  </th>
                </tr>
              </thead>

              <tbody>
                ${
                  partsRows ||
                  `
                  <tr>
                    <td colspan="4">
                      ${escapeHTML(t("jobs.noPartsAdded"))}
                    </td>
                  </tr>
                  `
                }
              </tbody>

            </table>

          </div>

          <div class="summary">

            <div class="summary-row">
              <span>
                ${escapeHTML(t("invoice.servicesSubtotal"))}:
              </span>

              <span>
                ₹${servicesTotal.toFixed(
                  2
                )}
              </span>
            </div>

            <div class="summary-row">
              <span>
                ${escapeHTML(t("invoice.partsSubtotal"))}:
              </span>

              <span>
                ₹${partsTotal.toFixed(
                  2
                )}
              </span>
            </div>

            <div class="summary-row">
              <span>
                ${escapeHTML(t("invoice.laborFee"))}:
              </span>

              <span>
                ₹${laborFee.toFixed(
                  2
                )}
              </span>
            </div>

            ${
              discountAmount > 0
                ? `
                <div class="summary-row">
                  <span>
                    ${escapeHTML(t("invoice.discount"))}:
                  </span>

                  <span>
                    -₹${discountAmount.toFixed(
                      2
                    )}
                  </span>
                </div>
                `
                : ""
            }

            ${
              gstEnabled
                ? `
                <div class="summary-row">
                  <span>
                    ${escapeHTML(t("staticUI.invoice.gst"))} (${gstPercent}%):
                  </span>

                  <span>
                    +₹${gstAmount.toFixed(
                      2
                    )}
                  </span>
                </div>
                `
                : ""
            }

            <div class="summary-row grand-total">

              <span>
                ${escapeHTML(t("invoice.grandTotal"))}:
              </span>

              <span>
                ₹${grandTotal}
              </span>

            </div>

          </div>

        </body>
      </html>
    `
  }

  // ---------------------------------------------------------------------------
  // GENERATE PDF
  // ---------------------------------------------------------------------------

  const handleGeneratePDF =
    async () => {
      try {
        if (!job) {
          Alert.alert(
            t("common.errorTitle"),
            t("staticUI.invoice.dataUnavailable")
          )
          return
        }

        const html =
          generateHTML()

        if (
          Platform.OS === "web"
        ) {
          const printWindow =
            window.open(
              "",
              "_blank"
            )

          if (printWindow) {
            printWindow.document.write(
              html
            )

            printWindow.document.close()

            printWindow.print()
          }
        } else {
          const { uri } =
            await Print.printToFileAsync(
              {
                html,
              }
            )

          if (
            await Sharing.isAvailableAsync()
          ) {
            await Sharing.shareAsync(
              uri,
              {
                UTI: ".pdf",
                mimeType:
                  "application/pdf",
                dialogTitle:
                  t("invoice.generatePDF"),
              }
            )
          } else {
            Alert.alert(
              t("common.successTitle"),
              `${t("staticUI.invoice.savedTo")} ${uri}`
            )
          }
        }
      } catch {
        console.error("[Invoice] Failed to generate PDF.")

        Alert.alert(
          t("common.errorTitle"),
          t("staticUI.invoice.pdfFailed")
        )
      }
    }

  // ---------------------------------------------------------------------------
  // SHARE INVOICE
  // ---------------------------------------------------------------------------

  const handleShareInvoice =
    async () => {
      try {
        if (!job) {
          Alert.alert(
            t("common.errorTitle"),
            t("staticUI.invoice.dataUnavailable")
          )
          return
        }

        const html =
          generateHTML()

        if (
          Platform.OS === "web"
        ) {
          if (
            typeof navigator !==
              "undefined" &&
            navigator.share
          ) {
            const invoiceId =
              job?._id ||
              job?.jobId ||
              ""

            await navigator.share({
              title:
                `${t("invoice.title")} INV-${String(
                  invoiceId
                )
                  .slice(0, 8)
                  .toUpperCase()}`,

              text:
                `${t("invoice.title")} - ${job?.customerName || t("customers.title")}`,

              url:
                typeof window !==
                "undefined"
                  ? window.location.href
                  : "",
            })
          } else {
            Alert.alert(
              t("staticUI.common.noticeTitle"),
              t("staticUI.invoice.shareWebUnavailable")
            )
          }
        } else {
          const { uri } =
            await Print.printToFileAsync(
              {
                html,
              }
            )

          const canShare =
            await Sharing.isAvailableAsync()

          if (canShare) {
            await Sharing.shareAsync(
              uri,
              {
                UTI: ".pdf",
                mimeType:
                  "application/pdf",
                dialogTitle:
                  `${t("invoice.share")} ${
                    job?.customerName ||
                    t("customers.title")
                  }`,
              }
            )
          } else {
            Alert.alert(
              t("common.errorTitle"),
              t("staticUI.invoice.shareDeviceUnavailable")
            )
          }
        }
      } catch {
        console.error("[Invoice] Failed to share invoice.")

        Alert.alert(
          t("common.errorTitle"),
          t("staticUI.invoice.shareFailed")
        )
      }
    }

  // ---------------------------------------------------------------------------
  // PRINT INVOICE
  // ---------------------------------------------------------------------------

  const handlePrintInvoice =
    async () => {
      try {
        if (!job) {
          Alert.alert(
            t("common.errorTitle"),
            t("staticUI.invoice.dataUnavailable")
          )
          return
        }

        const html =
          generateHTML()

        if (
          Platform.OS === "web"
        ) {
          const printWindow =
            window.open(
              "",
              "_blank"
            )

          if (printWindow) {
            printWindow.document.write(
              html
            )

            printWindow.document.close()

            printWindow.focus()

            printWindow.print()
          }
        } else {
          await Print.printAsync({
            html,
          })
        }
      } catch {
        console.error("[Invoice] Failed to print invoice.")

        Alert.alert(
          t("common.errorTitle"),
          t("staticUI.invoice.printFailed")
        )
      }
    }

  // ---------------------------------------------------------------------------
  // LOADING SCREEN
  // ---------------------------------------------------------------------------
  //
  // IMPORTANT:
  // Invoice settings and GST settings are NOT checked here.
  // They are optional.
  // ---------------------------------------------------------------------------

  if (loadFailed) {
    return (
      <View style={styles.container}>
        <SafeAreaView />
        <View style={styles.loader}>
          <Text style={{ marginBottom: 12 }}>
            {t("staticUI.invoice.loadFailed")}
          </Text>
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => void loadAll()}
          >
            <Text style={styles.primaryButtonText}>{t("common.retry")}</Text>
          </TouchableOpacity>
        </View>
      </View>
    )
  }

  if (loading || !garage || !job) {
    return (
      <View
        style={styles.container}
      >
        <SafeAreaView />

        <View
          style={
            styles.headerBar
          }
        >
          <TouchableOpacity
            style={
              styles.backButton
            }
            onPress={() =>
              navigation.goBack()
            }
            activeOpacity={0.7}
          >
            <Feather
              name="arrow-left"
              size={24}
              color="#111827"
            />
          </TouchableOpacity>

          <View
            style={
              styles.headerTextContainer
            }
          >
            <Text
              style={
                styles.heading
              }
            >
              {t("invoice.title")}
            </Text>

            <Text
              style={
                styles.subHeading
              }
            >
              {t("invoice.loadingSubtitle")}
            </Text>
          </View>
        </View>

        <View
          style={styles.loader}
        >
          <ActivityIndicator
            size="large"
            color="#2563EB"
          />
        </View>
      </View>
    )
  }

  // ---------------------------------------------------------------------------
  // MAIN UI
  // ---------------------------------------------------------------------------

  return (
    <ScrollView
      style={styles.container}
      showsVerticalScrollIndicator={
        false
      }
    >
      <SafeAreaView />

      {/* HEADER BAR */}

      <View
        style={styles.headerBar}
      >
        <TouchableOpacity
          style={
            styles.backButton
          }
          onPress={() =>
            navigation.goBack()
          }
          activeOpacity={0.7}
        >
          <Feather
            name="arrow-left"
            size={24}
            color="#111827"
          />
        </TouchableOpacity>

        <View
          style={
            styles.headerTextContainer
          }
        >
          <Text
            style={
              styles.heading
            }
          >
            {t("invoice.title")}
          </Text>

          <Text
            style={
              styles.subHeading
            }
          >
            {t("invoice.subtitle")}
          </Text>
        </View>
      </View>

      {/* ------------------------------------------------------------------ */}
      {/* GARAGE HEADER */}
      {/* ------------------------------------------------------------------ */}

      <View
        style={styles.header}
      >
        {invoiceSettings?.showGarageLogo !==
          false && (
          <View
            style={
              styles.logoContainer
            }
          >
            {garage.logo ? (
              <Image
                source={{
                  uri: garage.logo,
                }}
                style={
                  styles.logo
                }
              />
            ) : (
              <MaterialCommunityIcons
                name="garage"
                size={50}
                color="#2563EB"
              />
            )}
          </View>
        )}

        <Text
          style={
            styles.garageName
          }
        >
          {garage.garageName ||
            t("garageProfile.title")}
        </Text>

        <Text
          style={
            styles.garageSubtitle
          }
        >
          {t("invoice.owner")}{" "}
          :{" "}
          {garage.ownerName ||
            "-"}
        </Text>

        {invoiceSettings?.showGarageAddress !==
          false && (
          <>
            <Text
              style={
                styles.garageAddress
              }
            >
              {garage.address ||
                ""}
              {garage.city
                ? ` ${garage.city}`
                : ""}
              {garage.state
                ? `, ${garage.state}`
                : ""}
              {garage.pincode
                ? ` ${garage.pincode}`
                : ""}
            </Text>

            <Text
              style={
                styles.garagePhone
              }
            >
              {garage.phone ||
                "-"}
            </Text>
          </>
        )}

        {invoiceSettings?.showGSTNumber !==
          false &&
          gstEnabled &&
          gstSettings?.gstNumber && (
            <Text
              style={
                styles.gst
              }
            >
              {t("staticUI.invoice.gstin")}{" "}
              {
                gstSettings.gstNumber
              }
            </Text>
          )}

        <View
          style={
            styles.invoiceStrip
          }
        >
          <View>
            <Text
              style={
                styles.invoiceLabel
              }
            >
              {t("invoice.number")}
            </Text>

            <Text
              style={
                styles.invoiceValue
              }
            >
              INV-
              {String(
                job._id ||
                  job.jobId ||
                  ""
              )
                .slice(0, 8)
                .toUpperCase()}
            </Text>
          </View>

          <View>
            <Text
              style={
                styles.invoiceLabel
              }
            >
              {t("invoice.date")}
            </Text>

            <Text
              style={
                styles.invoiceValue
              }
            >
              {new Date(
                job.createdAt ||
                  Date.now()
              ).toLocaleDateString()}
            </Text>
          </View>
        </View>
      </View>

      {/* ------------------------------------------------------------------ */}
      {/* CUSTOMER */}
      {/* ------------------------------------------------------------------ */}

      <View
        style={styles.card}
      >
        <Text
          style={
            styles.cardTitle
          }
        >
          {t(
            "invoice.customerDetails"
          ) }
        </Text>

        <View
          style={styles.infoRow}
        >
          <Ionicons
            name="person-outline"
            size={18}
            color="#2563EB"
          />

          <Text
            style={
              styles.infoText
            }
          >
            {job.customerName ||
              "-"}
          </Text>
        </View>

        <View
          style={styles.infoRow}
        >
          <Ionicons
            name="call-outline"
            size={18}
            color="#2563EB"
          />

          <Text
            style={
              styles.infoText
            }
          >
            {job.phone ||
              "-"}
          </Text>
        </View>

        {invoiceSettings?.showCustomerAddress !==
          false && (
          <View
            style={
              styles.infoRow
            }
          >
            <Ionicons
              name="location-outline"
              size={18}
              color="#2563EB"
            />

            <Text
              style={
                styles.infoText
              }
            >
              {job.customerAddress ||
                "-"}
            </Text>
          </View>
        )}
      </View>

      {/* ------------------------------------------------------------------ */}
      {/* VEHICLE DETAILS */}
      {/* ------------------------------------------------------------------ */}

      {invoiceSettings?.showVehicleDetails !==
        false && (
        <View
          style={styles.card}
        >
          <Text
            style={
              styles.cardTitle
            }
          >
            {t(
              "invoice.vehicleDetails"
            ) }
          </Text>

          <View
            style={
              styles.vehicleHeader
            }
          >
            <MaterialCommunityIcons
              name={
              job.vehicleType === "2 Wheeler" ||
              job.vehicleType === "2-Wheeler" ||
              job.vehicleType === t("jobs.twoWheeler") ||
              job.vehicleType === t("garageProfile.vehicles.twoWheeler")
                  ? "motorbike"
                  : "car"
              }
              size={42}
              color="#2563EB"
            />

            <View
              style={{
                marginLeft: 15,
              }}
            >
              <Text
                style={
                  styles.vehicleNumber
                }
              >
                {job.vehicleNumber ||
                  "-"}
              </Text>

              <Text
                style={
                  styles.vehicleModel
                }
              >
                {job.vehicleBrand ||
                  ""}{" "}
                {job.vehicleModel ||
                  ""}
              </Text>
            </View>
          </View>

          <View
            style={
              styles.divider
            }
          />

          <View
            style={styles.grid}
          >
            <View
              style={
                styles.gridItem
              }
            >
              <Text
                style={
                  styles.label
                }
              >
                {t(
                  "invoice.vehicleType"
                ) }
              </Text>

              <Text
                style={
                  styles.value
                }
              >
                {localizeStoredValue(
                  job.vehicleType,
                  [
                    "jobs.twoWheeler",
                    "jobs.fourWheeler",
                    "garageProfile.vehicles.twoWheeler",
                    "garageProfile.vehicles.threeWheeler",
                    "garageProfile.vehicles.carSuv",
                  ],
                  t
                ) || "-"}
              </Text>
            </View>

            <View
              style={
                styles.gridItem
              }
            >
              <Text
                style={
                  styles.label
                }
              >
                {t(
                  "invoice.odometer"
                ) }
              </Text>

              <Text
                style={
                  styles.value
                }
              >
                {job.odometer
                  ? `${job.odometer} KM`
                  : "-"}
              </Text>
            </View>

            <View
              style={
                styles.gridItem
              }
            >
              <Text
                style={
                  styles.label
                }
              >
                {t(
                  "invoice.assignedWorker"
                ) }
              </Text>

              <Text
                style={
                  styles.value
                }
              >
                {job.workerName ||
                  assignedWorker?.name ||
                  "-"}
              </Text>
            </View>

            <View
              style={
                styles.gridItem
              }
            >
              <Text
                style={
                  styles.label
                }
              >
                {t(
                  "invoice.priority"
                ) }
              </Text>

              <Text
                style={
                  styles.value
                }
              >
                {localizeStoredValue(
                  job.priority,
                  ["jobs.priorityLow", "jobs.priorityNormal", "jobs.priorityHigh"],
                  t
                ) || t("jobs.priorityNormal")}
              </Text>
            </View>
          </View>
        </View>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* JOB INFORMATION */}
      {/* ------------------------------------------------------------------ */}

      <View
        style={styles.card}
      >
        <Text
          style={
            styles.cardTitle
          }
        >
          {t("invoice.jobInfo")}
        </Text>

        <Text
          style={
            styles.sectionLabel
          }
        >
          {t("invoice.complaint")}
        </Text>

        <Text
          style={
            styles.description
          }
        >
          {job.complaint ||
            "-"}
        </Text>

        <View
          style={{
            height: 12,
          }}
        />

        <Text
          style={
            styles.sectionLabel
          }
        >
          {t("invoice.inspectionNotes")}
        </Text>

        <Text
          style={
            styles.description
          }
        >
          {job.inspectionNotes ||
            "-"}
        </Text>

        {job.deliveryDate && (
          <>
            <View
              style={{
                height: 12,
              }}
            />

            <Text
              style={
                styles.sectionLabel
              }
            >
              {t("invoice.estDelivery")}
            </Text>

            <Text
              style={
                styles.description
              }
            >
              {new Date(
                job.deliveryDate
              ).toLocaleString()}
            </Text>
          </>
        )}
      </View>

      {/* ------------------------------------------------------------------ */}
      {/* SERVICES */}
      {/* ------------------------------------------------------------------ */}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>
          {t("invoice.servicesPerformed")}
        </Text>

        {(job.services || []).length === 0 ? (
          <Text style={{ color: "#9CA3AF", marginVertical: 8 }}>
            {t("jobs.noServicesAdded")}
          </Text>
        ) : (
          (job.services || []).map((service: any, index: number) => {
            const quantity = Number(service.quantity ?? 1)

            const estimatedPrice = Number(
              service.estimatedPrice ?? 0
            )

            const actualPrice =
              service.actualPrice !== undefined &&
              service.actualPrice !== null &&
              service.actualPrice !== ""
                ? Number(service.actualPrice)
                : estimatedPrice

            const safeQuantity = Number.isFinite(quantity)
              ? quantity
              : 1

            const safePrice = Number.isFinite(actualPrice)
              ? actualPrice
              : 0

            const itemTotal = safeQuantity * safePrice

            return (
              <View key={index} style={styles.invoiceItem}>
                {/* Row 1: Name + Qty */}
                <View style={styles.invoiceItemTopRow}>
                  <Text style={styles.invoiceItemName}>
                    {service.name}
                  </Text>

                  <Text style={styles.invoiceItemQty}>
                    {t("invoice.qty")}: {safeQuantity}
                  </Text>
                </View>

                {/* Row 2: Rate + Amount */}
                <View style={styles.invoiceItemBottomRow}>
                  <Text style={styles.invoiceItemRate}>
                    {t("invoice.rate")}: ₹
                    {safePrice.toFixed(2)}
                  </Text>

                  <Text style={styles.invoiceItemAmount}>
                    {t("invoice.amount")}: ₹
                    {itemTotal.toFixed(2)}
                  </Text>
                </View>
              </View>
            )
          })
        )}
      </View>

      {/* ------------------------------------------------------------------ */}
      {/* PARTS */}
      {/* ------------------------------------------------------------------ */}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>
          {t("invoice.partsSupplied")}
        </Text>

        {(job.parts || []).length === 0 ? (
          <Text style={{ color: "#9CA3AF", marginVertical: 8 }}>
            {t("jobs.noPartsAdded")}
          </Text>
        ) : (
          (job.parts || []).map((part: any, index: number) => {
            const quantity = Number(part.quantity ?? 1)

            const safeQuantity = Number.isFinite(quantity)
              ? quantity
              : 1

            const actualUnitPrice = getPartUnitPrice(part)
            const itemTotal = getPartTotal(part)

            return (
              <View key={index} style={styles.invoiceItem}>
                {/* Row 1: Name + Qty */}
                <View style={styles.invoiceItemTopRow}>
                  <Text style={styles.invoiceItemName}>
                    {part.name}
                  </Text>

                  <Text style={styles.invoiceItemQty}>
                    {t("invoice.qty")}: {safeQuantity}
                  </Text>
                </View>

                {/* Row 2: Rate + Amount */}
                <View style={styles.invoiceItemBottomRow}>
                  <Text style={styles.invoiceItemRate}>
                    {t("invoice.rate")}: ₹
                    {actualUnitPrice.toFixed(2)}
                  </Text>

                  <Text style={styles.invoiceItemAmount}>
                    {t("invoice.amount")}: ₹
                    {itemTotal.toFixed(2)}
                  </Text>
                </View>
              </View>
            )
          })
        )}
      </View>

      {/* ------------------------------------------------------------------ */}
      {/* BILL SUMMARY */}
      {/* ------------------------------------------------------------------ */}

      <View
        style={styles.card}
      >
        <Text
          style={
            styles.cardTitle
          }
        >
          {t("invoice.billSummary")}
        </Text>

        <View
          style={
            styles.summaryRow
          }
        >
          <Text
            style={
              styles.summaryLabel
            }
          >
            {t("invoice.servicesSubtotal")}
          </Text>

          <Text
            style={
              styles.summaryValue
            }
          >
            {formatMoney(
              servicesTotal
            )}
          </Text>
        </View>

        <View
          style={
            styles.summaryRow
          }
        >
          <Text
            style={
              styles.summaryLabel
            }
          >
            {t("invoice.partsSubtotal")}
          </Text>

          <Text
            style={
              styles.summaryValue
            }
          >
            +{" "}
            {formatMoney(
              partsTotal
            )}
          </Text>
        </View>

        <View
          style={
            styles.summaryRow
          }
        >
          <Text
            style={
              styles.summaryLabel
            }
          >
            {t("invoice.laborFee")}
          </Text>

          <Text
            style={
              styles.summaryValue
            }
          >
            +{" "}
            {formatMoney(
              laborFee
            )}
          </Text>
        </View>

        <View
          style={
            styles.summaryRow
          }
        >
          <Text
            style={
              styles.summaryLabel
            }
          >
            {t("invoice.subtotal")}
          </Text>

          <Text
            style={
              styles.summaryValue
            }
          >
            {formatMoney(
              subTotal
            )}
          </Text>
        </View>

        {discountAmount >
          0 && (
          <View
            style={
              styles.summaryRow
            }
          >
            <Text
              style={
                styles.summaryLabel
              }
            >
              {t("invoice.discount")}{" "}
              {discountType ===
              "percentage"
                ? `(${rawDiscountValue}%)`
                : t("staticUI.common.fixed")}
            </Text>

            <Text
              style={[
                styles.summaryValue,
                {
                  color:
                    "#059669",
                },
              ]}
            >
              -{" "}
              {formatMoney(
                discountAmount
              )}
            </Text>
          </View>
        )}

        {gstEnabled && (
          <View
            style={
              styles.summaryRow
            }
          >
            <Text
              style={
                styles.summaryLabel
              }
            >
              {t("staticUI.invoice.gst")} (
              {gstPercent}%)
            </Text>

            <Text
              style={
                styles.summaryValue
              }
            >
              +{" "}
              {formatMoney(
                gstAmount
              )}
            </Text>
          </View>
        )}

        <View
          style={
            styles.summaryRow
          }
        >
          <Text
            style={
              styles.summaryLabel
            }
          >
            {t("invoice.roundOff")}
          </Text>

          <Text
            style={
              styles.summaryValue
            }
          >
            {roundOff >= 0
              ? "+"
              : ""}
            {formatMoney(
              roundOff
            )}
          </Text>
        </View>

        <View
          style={
            styles.divider
          }
        />

        <View
          style={
            styles.summaryRow
          }
        >


          <View style={styles.grandTotalRow}>
            <Text style={styles.grandLabel}>
              {t("invoice.grandTotal") }
            </Text>

            <Text style={styles.grandValue}>
              ₹{grandTotal.toFixed(2)}
            </Text>
          </View>
        </View>
      </View>

      {/* ------------------------------------------------------------------ */}
      {/* WARRANTY */}
      {/* ------------------------------------------------------------------ */}

      <View
        style={styles.card}
      >
        <Text
          style={
            styles.cardTitle
          }
        >
          {t(
            "invoice.warrantyTerms"
          ) }
        </Text>

        <Text
          style={
            styles.description
          }
        >
          {invoiceSettings?.defaultWarranty ||
            t("staticUI.invoice.defaultWarranty")}
        </Text>
      </View>

      {/* ------------------------------------------------------------------ */}
      {/* TERMS */}
      {/* ------------------------------------------------------------------ */}

      <View
        style={styles.card}
      >
        <Text
          style={
            styles.cardTitle
          }
        >
          {t(
            "invoice.terms"
          ) }
        </Text>

        <Text
          style={
            styles.description
          }
        >
          {invoiceSettings?.terms ||
            t("staticUI.invoice.defaultTerms")}
        </Text>
      </View>

      {/* ------------------------------------------------------------------ */}
      {/* FOOTER NOTE */}
      {/* ------------------------------------------------------------------ */}

      {invoiceSettings?.footerNote ? (
        <View
          style={styles.card}
        >
          <Text
            style={{
              textAlign:
                "center",
              color:
                "#6B7280",
            }}
          >
            {
              invoiceSettings.footerNote
            }
          </Text>
        </View>
      ) : null}

      {/* ------------------------------------------------------------------ */}
      {/* SIGNATURES */}
      {/* ------------------------------------------------------------------ */}

      <View
        style={styles.card}
      >
        <View
          style={{
            flexDirection:
              "row",
            justifyContent:
              "space-between",
          }}
        >
          <View
            style={{
              alignItems:
                "center",
            }}
          >
            <View
              style={
                styles.signatureLine
              }
            />

            <Text
              style={
                styles.signatureText
              }
            >
              {t(
                "invoice.customerSig"
              ) }
            </Text>
          </View>

          <View
            style={{
              alignItems:
                "center",
            }}
          >
            <View
              style={
                styles.signatureLine
              }
            />

            <Text
              style={
                styles.signatureText
              }
            >
              {t(
                "invoice.authSig"
              ) }
            </Text>
          </View>
        </View>
      </View>

      {/* ------------------------------------------------------------------ */}
      {/* ACTIONS */}
      {/* ------------------------------------------------------------------ */}

      <TouchableOpacity
        testID="invoice-generate-pdf-button"
        disabled={
          job.status !==
          "completed"
        }
        onPress={
          handleGeneratePDF
        }
        style={[
          styles.primaryButton,
          job.status !==
            "completed" &&
            styles.disabledButton,
        ]}
      >
        <Ionicons
          name="document-text-outline"
          size={22}
          color="white"
        />

        <Text
          style={
            styles.primaryButtonText
          }
        >
          {t(
            "invoice.generatePDF"
          ) }
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        testID="invoice-share-button"
        style={
          styles.secondaryButton
        }
        onPress={
          handleShareInvoice
        }
      >
        <Ionicons
          name="share-social-outline"
          size={22}
          color="#2563EB"
        />

        <Text
          style={
            styles.secondaryButtonText
          }
        >
          {t(
            "invoice.share"
          ) }
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        testID="invoice-print-button"
        style={
          styles.secondaryButton
        }
        onPress={
          handlePrintInvoice
        }
      >
        <Ionicons
          name="print-outline"
          size={22}
          color="#2563EB"
        />

        <Text
          style={
            styles.secondaryButtonText
          }
        >
          {t(
            "invoice.print"
          ) }
        </Text>
      </TouchableOpacity>

      <View
        style={{
          height: 40,
        }}
      />
    </ScrollView>
  )
}

// =============================================================================
// STYLES
// =============================================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor:
      "#F3F4F6",
    paddingHorizontal: 18,
    paddingTop: 10,
  },

  loader: {
    flex: 1,
    justifyContent:
      "center",
    alignItems:
      "center",
    marginTop: 100,
  },

  // ---------------------------------------------------------------------------
  // HEADER BAR
  // ---------------------------------------------------------------------------

  headerBar: {
    flexDirection:
      "row",
    alignItems:
      "center",
    marginBottom: 20,
    marginTop: 10,
  },

  backButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor:
      "#FFFFFF",
    justifyContent:
      "center",
    alignItems:
      "center",
    marginRight: 12,
    borderWidth: 1,
    borderColor:
      "#E5E7EB",
  },

  headerTextContainer: {
    flex: 1,
  },

  heading: {
    fontSize: 24,
    fontWeight:
      "bold",
    color:
      "#111827",
  },

  subHeading: {
    color:
      "#6B7280",
    fontSize: 13,
    marginTop: 2,
  },

  // ---------------------------------------------------------------------------
  // GARAGE HEADER
  // ---------------------------------------------------------------------------

  header: {
    backgroundColor:
      "white",
    paddingVertical: 24,
    paddingHorizontal: 20,
    alignItems:
      "center",
    marginBottom: 16,
    borderRadius: 20,
    elevation: 2,
  },

  logoContainer: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor:
      "#EFF6FF",
    justifyContent:
      "center",
    alignItems:
      "center",
    marginBottom: 15,
  },

  logo: {
    width: 65,
    height: 65,
    resizeMode:
      "contain",
  },

  garageName: {
    fontSize: 24,
    fontWeight:
      "700",
    color:
      "#111827",
  },

  garageSubtitle: {
    marginTop: 4,
    fontSize: 15,
    color:
      "#374151",
  },

  garageAddress: {
    marginTop: 10,
    color:
      "#6B7280",
    textAlign:
      "center",
  },

  garagePhone: {
    marginTop: 4,
    color:
      "#6B7280",
  },

  gst: {
    marginTop: 6,
    fontWeight:
      "600",
    color:
      "#111827",
  },

  invoiceStrip: {
    marginTop: 22,
    paddingTop: 18,
    borderTopWidth: 1,
    borderColor:
      "#E5E7EB",
    width: "100%",
    flexDirection:
      "row",
    justifyContent:
      "space-between",
  },

  invoiceLabel: {
    fontSize: 12,
    color:
      "#6B7280",
  },

  invoiceValue: {
    marginTop: 4,
    fontWeight:
      "700",
    fontSize: 15,
    color:
      "#111827",
  },

  // ---------------------------------------------------------------------------
  // CARD
  // ---------------------------------------------------------------------------

  card: {
    backgroundColor:
      "white",
    marginBottom: 16,
    borderRadius: 20,
    padding: 18,
    elevation: 2,
  },

  cardTitle: {
    fontSize: 18,
    fontWeight:
      "700",
    marginBottom: 16,
    color:
      "#111827",
  },

  // ---------------------------------------------------------------------------
  // COMMON
  // ---------------------------------------------------------------------------

  infoRow: {
    flexDirection:
      "row",
    alignItems:
      "center",
    marginBottom: 12,
  },

  infoText: {
    marginLeft: 10,
    flex: 1,
    fontSize: 15,
    color:
      "#374151",
  },

  divider: {
    height: 1,
    backgroundColor:
      "#E5E7EB",
    marginVertical: 18,
  },

  // ---------------------------------------------------------------------------
  // VEHICLE
  // ---------------------------------------------------------------------------

  vehicleHeader: {
    flexDirection:
      "row",
    alignItems:
      "center",
  },

  vehicleNumber: {
    fontSize: 20,
    fontWeight:
      "700",
    color:
      "#111827",
  },

  vehicleModel: {
    marginTop: 4,
    color:
      "#6B7280",
  },

  grid: {
    flexDirection:
      "row",
    flexWrap:
      "wrap",
    justifyContent:
      "space-between",
  },

  gridItem: {
    width: "48%",
    marginBottom: 16,
  },

  label: {
    fontSize: 12,
    color:
      "#6B7280",
    marginBottom: 6,
  },

  value: {
    fontWeight:
      "600",
    fontSize: 15,
    color:
      "#111827",
  },

  sectionLabel: {
    fontWeight:
      "700",
    fontSize: 15,
    marginBottom: 8,
    color:
      "#111827",
  },

  description: {
    fontSize: 14,
    lineHeight: 24,
    color:
      "#4B5563",
  },

  // ---------------------------------------------------------------------------
  // TABLE
  // ---------------------------------------------------------------------------

  // ---------------------------------------------------------------------------
  // SUMMARY
  // ---------------------------------------------------------------------------

  summaryRow: {
    flexDirection:
      "row",
    justifyContent:
      "space-between",
    alignItems:
      "center",
    marginBottom: 14,
  },

  summaryLabel: {
    fontSize: 15,
    color:
      "#374151",
    flex: 1,
  },

  summaryValue: {
    fontSize: 15,
    fontWeight:
      "600",
    color:
      "#111827",
  },

  grandLabel: {
    flex: 1,
    flexShrink: 1,
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
  },

  grandValue: {
    flexShrink: 1,
    fontSize: 19,
    fontWeight: "700",
    color: "#16A34A",
    textAlign: "right",
  },

  grandTotalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    width: "100%",
  },

  // ---------------------------------------------------------------------------
  // SIGNATURE
  // ---------------------------------------------------------------------------

  signatureLine: {
    width: 120,
    borderBottomWidth:
      1.5,
    borderBottomColor:
      "#9CA3AF",
    marginBottom: 8,
    marginTop: 40,
  },

  signatureText: {
    fontSize: 13,
    color:
      "#6B7280",
  },

  // ---------------------------------------------------------------------------
  // BUTTONS
  // ---------------------------------------------------------------------------

  primaryButton: {
    backgroundColor:
      "#2563EB",
    marginBottom: 12,
    paddingVertical: 18,
    borderRadius: 18,
    alignItems:
      "center",
    justifyContent:
      "center",
    flexDirection:
      "row",
    elevation: 2,
  },

  primaryButtonText: {
    marginLeft: 10,
    color:
      "white",
    fontWeight:
      "700",
    fontSize: 16,
  },

  secondaryButton: {
    backgroundColor:
      "white",
    marginBottom: 12,
    paddingVertical: 18,
    borderRadius: 18,
    alignItems:
      "center",
    justifyContent:
      "center",
    flexDirection:
      "row",
    borderWidth: 1,
    borderColor:
      "#E5E7EB",
  },

  secondaryButtonText: {
    marginLeft: 10,
    fontSize: 16,
    fontWeight:
      "700",
    color:
      "#2563EB",
  },

  disabledButton: {
    backgroundColor:
      "#9CA3AF",
  },
  invoiceItem: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
    gap: 8,
  },

  invoiceItemTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },

  invoiceItemName: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
    color: "#111827",
  },

  invoiceItemQty: {
    fontSize: 12,
    color: "#6B7280",
    fontWeight: "500",
  },

  invoiceItemBottomRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },

  invoiceItemRate: {
    flex: 1,
    fontSize: 12,
    color: "#6B7280",
  },

  invoiceItemAmount: {
    flex: 1,
    fontSize: 12,
    fontWeight: "700",
    color: "#111827",
    textAlign: "right",
  }
})