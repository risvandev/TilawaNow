"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowLeft, Code2, Globe, Loader2, Server } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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

      <div className="grid gap-10 lg:grid-cols-[1fr_400px] lg:gap-14">
        <div className="min-w-0">
          <h1 className="text-3xl font-bold tracking-tight text-foreground md:text-4xl">Support TilawaNow</h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground md:text-lg">
            TilawaNow is free, with no ads, no accounts and nothing locked behind a payment. It keeps running because people who use it chip in.
          </p>

          <h2 className="mt-10 text-lg font-semibold text-foreground">What your donation pays for</h2>
          <ul className="mt-4 space-y-4">
            {[
              { icon: Server, title: "Fast, reliable hosting", body: "The app runs on free hosting today. As more people listen, it needs paid servers to stay quick everywhere." },
              { icon: Globe, title: "A permanent home", body: "A dedicated domain, so links you share keep working." },
              { icon: Code2, title: "New features", body: "Time to keep building: more reciters, better offline listening, and tools for understanding." },
            ].map(({ icon: Icon, title, body }) => (
              <li key={title} className="flex gap-4">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-muted"><Icon className="h-5 w-5" /></span>
                <span>
                  <span className="block font-medium text-foreground">{title}</span>
                  <span className="mt-0.5 block text-sm leading-relaxed text-muted-foreground">{body}</span>
                </span>
              </li>
            ))}
          </ul>

          <h2 className="mt-12 text-lg font-semibold text-foreground">Questions</h2>
          <dl className="mt-4 divide-y divide-border rounded-2xl border border-border bg-card">
            {[
              { q: "How can I pay?", a: "Through Razorpay, with UPI, net banking or a debit or credit card, including international cards." },
              { q: "Do I get anything extra?", a: "No. Everything in TilawaNow is free for everyone and always will be. Your support keeps it that way." },
              { q: "Can I stop a monthly donation?", a: "Yes, at any time. Contact us and we'll cancel it." },
              { q: "Can I get a refund or a tax receipt?", a: "Donations are voluntary and final, and they aren't tax-deductible (there is no 80G certificate)." },
            ].map(({ q, a }) => (
              <div key={q} className="px-5 py-4">
                <dt className="text-sm font-medium text-foreground">{q}</dt>
                <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">{a}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-sm text-muted-foreground">
            Read how donations are used in the <Link href="/funding-policy" className="text-foreground underline underline-offset-4">funding policy</Link>, or{" "}
            <Link href="/contact" className="text-foreground underline underline-offset-4">contact us</Link>.
          </p>

          <p className="mt-10 text-foreground">Jazakallah khair,</p>
          <p className="text-sm text-muted-foreground">Muhammed Risvan</p>
        </div>

        <aside aria-labelledby="donate-title" className="lg:sticky lg:top-20 lg:self-start">
          <div className="rounded-2xl border border-border bg-card p-5 md:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 id="donate-title" className="font-semibold text-foreground">Donate</h2>
              <label className="sr-only" htmlFor="currency">Currency</label>
              <select id="currency" value={currency} onChange={(e) => handleCurrencyChange(e.target.value as CurrencyCode)}
                className="h-9 rounded-full border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {Object.keys(CURRENCY_CONFIG).map((code) => <option key={code} value={code}>{code}</option>)}
              </select>
            </div>

            <div role="radiogroup" aria-label="How often" className="mt-4 grid grid-cols-2 rounded-full bg-muted p-1">
              {(["one-time", "monthly"] as const).map((type) => (
                <button key={type} type="button" role="radio" aria-checked={donationType === type} onClick={() => handleDonationTypeChange(type)}
                  className={cn("rounded-full py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    donationType === type ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>
                  {type === "one-time" ? "Once" : "Monthly"}
                </button>
              ))}
            </div>

            <div role="radiogroup" aria-label="Amount" className="mt-4 grid grid-cols-3 gap-2">
              {amounts.map((amt) => (
                <button key={amt} type="button" role="radio" aria-checked={selectedTier === amt}
                  onClick={() => { setSelectedTier(amt); setCustomAmount(""); }}
                  className={cn("h-11 rounded-full border text-sm font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    selectedTier === amt ? "border-foreground bg-foreground text-background" : "border-border text-foreground hover:bg-muted")}>
                  {currentConfig.symbol}{amt.toLocaleString()}
                </button>
              ))}
            </div>

            {donationType === "one-time" && (
              <div className="relative mt-2">
                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">{currentConfig.symbol}</span>
                <label htmlFor="custom-amount" className="sr-only">Another amount</label>
                <Input id="custom-amount" type="number" inputMode="decimal" min={1} value={customAmount} placeholder="Another amount"
                  onChange={(e) => { setSelectedTier("custom"); setCustomAmount(e.target.value); }}
                  onFocus={() => setSelectedTier("custom")}
                  className={cn("h-11 rounded-full pl-8", selectedTier === "custom" && "border-foreground")} />
              </div>
            )}

            <Button className="mt-5 h-12 w-full rounded-full text-base" onClick={handleRazorpayDonate}
              disabled={isProcessingDonation || !currentAmount || currentAmount < 1}>
              {isProcessingDonation ? <><Loader2 className="h-5 w-5 animate-spin" /> Opening payment</>
                : formatted ? (donationType === "monthly" ? `Donate ${formatted} a month` : `Donate ${formatted}`) : "Choose an amount"}
            </Button>
            <p className="mt-3 text-center text-xs text-muted-foreground">Payments are handled by Razorpay. We never see your card details.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
