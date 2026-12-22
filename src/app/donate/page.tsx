"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowLeft, Heart, Loader2, Lock } from "lucide-react";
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

  const symbol = currentConfig.symbol;
  const formatted = currentAmount > 0 ? `${symbol}${currentAmount.toLocaleString()}` : "";

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <div className="relative overflow-hidden border-b border-border/40 bg-secondary/10">
        <div className="container mx-auto max-w-7xl px-4 pt-5 md:px-8 md:pt-6">
          <button type="button" onClick={handleBack}
            className="inline-flex items-center gap-2 rounded-full px-2 py-1.5 -ml-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <ArrowLeft className="h-4 w-4" /> Back to app
          </button>
        </div>

        <div className="container relative z-10 mx-auto max-w-7xl px-4 pb-12 pt-8 md:px-8 md:pb-24 md:pt-14">
          <div className="flex flex-col items-center justify-between gap-12 lg:flex-row lg:items-start lg:gap-16">

            <div className="w-full pt-2 text-left md:text-center lg:w-1/2 lg:pt-12 lg:text-left">
              <h1 className="mb-6 text-4xl font-extrabold tracking-tight text-foreground md:text-6xl">Support core development</h1>
              <div className="mx-0 max-w-xl text-xl leading-relaxed text-muted-foreground md:mx-auto md:text-2xl lg:mx-0">
                <p className="mb-4">If every active user gave {symbol}{currentConfig.defaultAmount} this month, TilawaNow would be funded for the entire year.</p>
                <p>Every donation counts. Thank you!</p>
              </div>
            </div>

            <div className="flex w-full justify-center lg:w-1/2 lg:justify-end">
              <div className="w-full max-w-lg rounded-2xl border border-border/40 bg-card p-6 shadow-sm md:p-8">
                <div role="radiogroup" aria-label="How often" className="mb-6 flex rounded-xl bg-secondary/30 p-1">
                  {(["monthly", "one-time"] as const).map((type) => (
                    <button key={type} type="button" role="radio" aria-checked={donationType === type} onClick={() => handleDonationTypeChange(type)}
                      className={cn("flex-1 rounded-lg py-3 text-sm font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        donationType === type ? "bg-premium-accent text-white shadow-md" : "text-premium-accent hover:bg-secondary/50")}>
                      {type === "monthly" ? "Monthly" : "One-time"}
                    </button>
                  ))}
                </div>

                <div role="radiogroup" aria-label="Amount" className="mb-8 grid grid-cols-3 gap-2 sm:gap-3">
                  {amounts.map((amt) => (
                    <button key={amt} type="button" role="radio" aria-checked={selectedTier === amt}
                      onClick={() => { setSelectedTier(amt); setCustomAmount(""); }}
                      className={cn("rounded-lg border-2 px-1 py-3 text-sm font-bold tabular-nums transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-lg",
                        selectedTier === amt ? "border-premium-accent bg-premium-accent text-white" : "border-border/40 text-foreground hover:border-premium-accent/40 hover:bg-secondary/20")}>
                      {symbol}{amt.toLocaleString()}
                    </button>
                  ))}
                </div>

                <h2 className="mb-4 text-xl font-medium text-foreground">
                  {donationType === "one-time" ? <>Donate, just <span className="font-bold">once</span></> : <>Donate <span className="font-bold">monthly</span></>}
                </h2>

                <div className="mb-6 flex flex-row gap-2 sm:gap-4">
                  {donationType === "one-time" && (
                    <div className="relative w-5/12 shrink-0 sm:w-1/3">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-base font-medium text-muted-foreground sm:left-4 sm:text-lg">{symbol}</span>
                      <label htmlFor="custom-amount" className="sr-only">Another amount</label>
                      <Input id="custom-amount" type="number" inputMode="decimal" min={1} value={customAmount} placeholder="Other"
                        onChange={(e) => { setSelectedTier("custom"); setCustomAmount(e.target.value); }}
                        onFocus={() => setSelectedTier("custom")}
                        className={cn("h-12 rounded-lg border-2 pl-7 text-base font-medium sm:pl-10 sm:text-lg", selectedTier === "custom" ? "border-premium-accent" : "border-border/40")} />
                    </div>
                  )}
                  <Button onClick={handleRazorpayDonate} disabled={isProcessingDonation || !currentAmount || currentAmount < 1}
                    className="relative h-12 flex-1 overflow-hidden rounded-lg bg-[#EF4444] text-base font-bold text-white shadow-md transition-all hover:bg-[#DC2626] sm:text-lg">
                    {isProcessingDonation ? <Loader2 className="h-6 w-6 animate-spin" /> : (
                      <>
                        <Heart aria-hidden className="absolute bottom-2 left-6 h-3 w-3 rotate-[-12deg] text-white/30" fill="currentColor" />
                        <Heart aria-hidden className="absolute right-12 top-2 h-4 w-4 rotate-[15deg] text-white/20" fill="currentColor" />
                        <Heart aria-hidden className="absolute bottom-3 right-8 h-5 w-5 rotate-[-5deg] text-white/20" fill="currentColor" />
                        <span>{formatted ? `Donate ${formatted}${donationType === "monthly" ? " a month" : ""}` : "Donate"}</span>
                      </>
                    )}
                  </Button>
                </div>

                <div className="flex items-center justify-between border-t border-border/40 pt-4">
                  <Link href="/funding-policy" className="text-sm text-muted-foreground underline decoration-border underline-offset-4 hover:text-foreground">Funding policy</Link>
                  <label className="sr-only" htmlFor="currency">Currency</label>
                  <select id="currency" value={currency} onChange={(e) => handleCurrencyChange(e.target.value as CurrencyCode)}
                    className="cursor-pointer rounded-md border border-border/40 bg-secondary/20 px-3 py-1.5 text-xs font-bold text-foreground transition-colors hover:bg-secondary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    {Object.keys(CURRENCY_CONFIG).map((code) => <option key={code} value={code}>{code}</option>)}
                  </select>
                </div>

                <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                  <Lock aria-hidden className="h-3 w-3" /> Secured by Razorpay
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto max-w-7xl flex-1 px-4 py-10 md:px-8 md:py-24">
        <div className="mx-auto max-w-4xl lg:mx-0">
          <h2 className="mb-6 border-b border-border/40 pb-3 text-2xl font-bold text-foreground md:mb-8 md:pb-4 md:text-3xl">Why donate?</h2>

          <div className="space-y-4 text-sm leading-relaxed text-muted-foreground md:space-y-6 md:text-lg">
            <p>TilawaNow is built with a simple vision: to create the most beautiful, distraction-free environment for reading, listening to and reflecting on the Qur&rsquo;an.</p>
            <p>Unlike many platforms, TilawaNow is free of ads, accounts and paywalls. It was built by Muhammed Risvan over months of dedicated development and is community-owned and open source.</p>
            <p>Today it runs on free-tier hosting (Vercel) and uses the Quran.com API as its main data source. As the community and traffic grow, it needs paid, fast and reliable hosting, a dedicated domain, and time to keep building new features.</p>
            <p>Your contribution, whatever its size, directly funds this and keeps TilawaNow fast and accessible to the Ummah worldwide.</p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 border-t border-border/40 pt-6 md:mt-12 md:grid-cols-2 md:gap-8 md:pt-8">
            <div className="space-y-1.5 md:space-y-2">
              <h3 className="text-base font-bold text-foreground md:text-lg">How do payments work, and are there refunds or tax benefits?</h3>
              <p className="text-sm leading-relaxed text-muted-foreground md:text-base">
                Payments are processed securely by Razorpay (UPI, net banking, and Indian or international cards). Because these are voluntary contributions to running costs, they are final, non-refundable, and not tax-deductible (no 80G certificate).
              </p>
            </div>
            <div className="space-y-1.5 md:space-y-2">
              <h3 className="text-base font-bold text-foreground md:text-lg">Do I get premium features, and can I cancel monthly support?</h3>
              <p className="text-sm leading-relaxed text-muted-foreground md:text-base">
                TilawaNow will always be completely free and open source, so there are no premium features to unlock; your support keeps it ad-free and fast. A monthly plan can be cancelled at any time: <Link href="/contact" className="text-foreground underline underline-offset-4">contact us</Link>.
              </p>
            </div>
          </div>

          <div className="mt-8 border-t border-border/40 pt-6 md:mt-12 md:pt-8">
            <p className="text-lg font-bold text-foreground md:text-xl">Jazakallah khair,</p>
            <p className="mt-1 text-sm text-muted-foreground">Muhammed Risvan</p>
          </div>
        </div>
      </div>
    </div>
  );
}
