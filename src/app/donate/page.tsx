"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowLeft, Loader2 } from "lucide-react";
import { getUserData } from "@/lib/user-data/store";
import { useSmartBack } from "@/hooks/use-smart-back";
import { cn } from "@/lib/utils";

const CURRENCY_CONFIG = {
  INR: {
    symbol: "₹",
    oneTimeAmounts: [100, 250, 500, 1000, 2500, 5000],
    monthlyAmounts: [100, 300, 500, 1000],
    defaultAmount: 100
  },
  USD: {
    symbol: "$",
    oneTimeAmounts: [5, 10, 25, 50, 100, 250],
    monthlyAmounts: [5, 10, 25, 50],
    defaultAmount: 10
  },
  EUR: {
    symbol: "€",
    oneTimeAmounts: [5, 10, 25, 50, 100, 250],
    monthlyAmounts: [5, 10, 25, 50],
    defaultAmount: 10
  },
  GBP: {
    symbol: "£",
    oneTimeAmounts: [5, 10, 25, 50, 100, 250],
    monthlyAmounts: [5, 10, 25, 50],
    defaultAmount: 10
  },
};
type CurrencyCode = keyof typeof CURRENCY_CONFIG;

export default function DonatePage() {
  const navigate = useRouter();
  const handleBack = useSmartBack("/");

  const [currency, setCurrency] = useState<CurrencyCode>("INR");
  const [donationType, setDonationType] = useState<"monthly" | "one-time">("one-time");
  const [selectedTier, setSelectedTier] = useState<number | "custom">(100);
  const [customAmount, setCustomAmount] = useState<string>("");
  const [isProcessingDonation, setIsProcessingDonation] = useState(false);
  useEffect(() => {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
      const lang = navigator.language || "";
      let detectedCurrency: CurrencyCode = "USD"; // Global fallback

      if (tz.includes("Kolkata") || tz.includes("Calcutta") || lang.includes("IN")) {
        detectedCurrency = "INR";
      } else if (tz.includes("London") || tz.includes("Belfast") || lang.includes("GB")) {
        detectedCurrency = "GBP";
      } else if (tz.includes("Europe") || lang.includes("FR") || lang.includes("DE") || lang.includes("IT") || lang.includes("ES")) {
        detectedCurrency = "EUR";
      }

      setCurrency(detectedCurrency);
      setSelectedTier(CURRENCY_CONFIG[detectedCurrency].defaultAmount);
    } catch (e) {
      // Ignore and fallback to default (INR/USD)
    }
  }, []);

  const currentConfig = CURRENCY_CONFIG[currency];
  const amounts = donationType === "monthly" ? currentConfig.monthlyAmounts : currentConfig.oneTimeAmounts;
  const currentAmount = selectedTier === "custom" ? Number(customAmount) : selectedTier;

  const handleCurrencyChange = (newCurrency: CurrencyCode) => {
    setCurrency(newCurrency);
    setSelectedTier(CURRENCY_CONFIG[newCurrency].defaultAmount);
    setCustomAmount("");
  };

  const handleDonationTypeChange = (type: "monthly" | "one-time") => {
    setDonationType(type);
    const newConfig = CURRENCY_CONFIG[currency];
    const newAmounts = type === "monthly" ? newConfig.monthlyAmounts : newConfig.oneTimeAmounts;
    if (selectedTier === "custom" || !newAmounts.includes(selectedTier)) {
      setSelectedTier(newAmounts[0]);
      setCustomAmount("");
    }
  };

  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      if ((window as any).Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handleRazorpayDonate = async () => {
    if (!currentAmount || currentAmount < 1) return;

    setIsProcessingDonation(true);
    try {
      const isLoaded = await loadRazorpayScript();

      const response = await fetch("/api/razorpay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: currentAmount, currency, donationType, useFallback: !isLoaded }),
      });
      const data = await response.json();

      if (!response.ok) throw new Error(data.error || "Failed to create payment session");

      // If adblocker blocked the script OR we got a payment link fallback, redirect directly
      if (!isLoaded || data.payment_link) {
        if (data.payment_link) {
          window.location.href = data.payment_link;
        } else {
          toast.error("The payment window was blocked. Turn off your ad blocker or privacy shield for this site, then try again.");
        }
        return;
      }

      const options: any = {
        key: data.key_id,
        name: "TilawaNow",
        description: donationType === "monthly" ? "Monthly support for TilawaNow" : "Donation to TilawaNow",
        prefill: {
          name: getUserData().name || "",
        },
        theme: {
          color: "#02042B",
        },
      };

      if (data.type === "subscription") {
        options.subscription_id = data.id;
        options.handler = function (response: any) {
          toast.success("Thank you. Your monthly support has started. Jazakallah khair.");
          navigate.push("/");
        };
      } else {
        options.amount = data.amount;
        options.currency = data.currency;
        options.order_id = data.id;
        options.handler = function (response: any) {
          toast.success("Thank you for your donation. Jazakallah khair.");
          navigate.push("/");
        };
      }

      const paymentObject = new (window as any).Razorpay(options);
      paymentObject.open();
    } catch (error: any) {
      toast.error(error.message ? `Payment didn't go through: ${error.message}` : "Payment didn't go through. You haven't been charged; try again.");
    } finally {
      setIsProcessingDonation(false);
    }
  };

  const formatted = currentAmount > 0 ? `${currentConfig.symbol}${currentAmount.toLocaleString()}` : "";

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-32 pt-4 md:px-8 md:pb-20 md:pt-10">
      <button type="button" onClick={handleBack} className="-ml-2 mb-6 inline-flex items-center gap-2 rounded-full px-2 py-1.5 text-sm text-muted-foreground hover:text-foreground md:hidden">
        <ArrowLeft className="h-4 w-4" /> Back
      </button>

      <h1 className="sr-only">Support TilawaNow</h1>

      <article className="letter-sheet">
        <div className="letter-frame grid lg:grid-cols-[1fr_360px]">
          <div className="px-6 py-8 sm:px-10 sm:py-12">
            <p dir="rtl" lang="ar" className="letter-rule font-calligraphy text-4xl leading-[1.6]">السلام عليكم</p>
            <div className="letter-body mt-6 max-w-[34em] space-y-5">
              <p>
                I&rsquo;m Risvan, and I build TilawaNow on my own. I wanted a place to listen to the Qur&rsquo;an and read it
                without ads, sign-ups or anything locked behind a payment, so that&rsquo;s what it is, and I&rsquo;d like to keep
                it that way.
              </p>
              <p>
                Today it runs on free hosting, with text and recitations from Quran.com. As more people listen each day, it
                needs paid servers to stay quick, a proper domain so the links you share keep working, and time for me to keep
                building it.
              </p>
              <p>If TilawaNow has been useful to you, a gift of any size helps carry that.</p>
            </div>
            <p className="letter-body mt-8">Jazakallah khair,</p>
            <p className="letter-body letter-muted">Muhammed Risvan</p>
          </div>

          <section aria-labelledby="slip-title" className="reply-slip px-6 py-8 sm:px-10 lg:px-8 lg:py-12">
            <h2 id="slip-title" className="text-sm font-medium">Your gift</h2>

            <div role="radiogroup" aria-label="How often" className="mt-4 flex gap-5 text-sm">
              {(["one-time", "monthly"] as const).map((type) => (
                <button key={type} type="button" role="radio" aria-checked={donationType === type} onClick={() => handleDonationTypeChange(type)}
                  className={cn("border-b-2 pb-1 transition-colors", donationType === type ? "border-current font-medium" : "letter-muted border-transparent hover:text-current")}>
                  {type === "one-time" ? "Just once" : "Every month"}
                </button>
              ))}
            </div>

            <div role="radiogroup" aria-label="Amount" className="mt-5 grid grid-cols-3 gap-2">
              {amounts.map((amt) => (
                <button key={amt} type="button" role="radio" aria-checked={selectedTier === amt}
                  onClick={() => { setSelectedTier(amt); setCustomAmount(""); }}
                  className="slip-choice h-11 rounded-full text-sm font-medium tabular-nums">
                  {currentConfig.symbol}{amt.toLocaleString()}
                </button>
              ))}
            </div>

            {donationType === "one-time" && (
              <div className="mt-4 flex items-baseline gap-2">
                <span className="letter-muted text-sm">{currentConfig.symbol}</span>
                <label htmlFor="custom-amount" className="sr-only">Another amount</label>
                <input id="custom-amount" type="number" inputMode="decimal" min={1} value={customAmount} placeholder="Another amount"
                  onChange={(e) => { setSelectedTier("custom"); setCustomAmount(e.target.value); }}
                  onFocus={() => setSelectedTier("custom")}
                  className="slip-input h-10 w-full text-sm" />
              </div>
            )}

            <button type="button" onClick={handleRazorpayDonate} disabled={isProcessingDonation || !currentAmount || currentAmount < 1}
              className="slip-button mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full text-base font-medium transition-opacity">
              {isProcessingDonation ? <><Loader2 className="h-5 w-5 animate-spin" /> Opening payment</>
                : formatted ? (donationType === "monthly" ? `Give ${formatted} a month` : `Give ${formatted}`) : "Choose an amount"}
            </button>

            <div className="letter-muted mt-4 flex items-center justify-between gap-3 text-xs">
              <span>Paid securely through Razorpay</span>
              <label className="sr-only" htmlFor="currency">Currency</label>
              <select id="currency" value={currency} onChange={(e) => handleCurrencyChange(e.target.value as CurrencyCode)}
                className="slip-input h-8 cursor-pointer pr-1 text-xs">
                {Object.keys(CURRENCY_CONFIG).map((code) => <option key={code} value={code} className="bg-background text-foreground">{code}</option>)}
              </select>
            </div>
          </section>
        </div>
      </article>

      <section aria-labelledby="questions" className="mx-auto mt-14 max-w-2xl">
        <h2 id="questions" className="text-lg font-semibold text-foreground">Questions</h2>
        <dl className="mt-4 space-y-5 text-sm leading-relaxed">
          {[
            { q: "How can I pay?", a: "With UPI, net banking, or a debit or credit card, including cards from outside India. Razorpay handles the payment; TilawaNow never sees your card details." },
            { q: "Do I get anything for it?", a: "No. Everything in TilawaNow is free for everyone, and will stay that way." },
            { q: "Can I stop giving monthly?", a: "Yes, at any time. Write to me and I'll cancel it." },
            { q: "Refunds and tax receipts", a: "Gifts are voluntary and final, and they aren't tax-deductible (there is no 80G certificate)." },
          ].map(({ q, a }) => (
            <div key={q} className="border-b border-border pb-5 last:border-0">
              <dt className="font-medium text-foreground">{q}</dt>
              <dd className="mt-1 text-muted-foreground">{a}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-6 text-sm text-muted-foreground">
          How gifts are used is set out in the <Link href="/funding-policy" className="text-foreground underline underline-offset-4">funding policy</Link>.
          Questions? <Link href="/contact" className="text-foreground underline underline-offset-4">Get in touch</Link>.
        </p>
      </section>
    </div>
  );
}
