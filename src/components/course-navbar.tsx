"use client";

import { useEffect } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { useLocale } from "@/components/language-provider";
import LanguageToggle from "@/components/language-toggle";

interface CourseNavbarProps {
  courseName: string;
  courseId: string;
  token?: string;
  isAdmin?: boolean;
  activePage: "heatmap" | "availability" | "participants" | "settings";
  email?: string;
}

export default function CourseNavbar({
  courseName,
  courseId,
  token,
  isAdmin,
  activePage,
  email,
}: CourseNavbarProps) {
  const { t } = useLocale();

  useEffect(() => {
    document.title = `${courseName} | ${t("home.title")}`;
  }, [courseName, t]);

  const links: { label: string; href: string; key: string; show: boolean }[] = [
    {
      label: t("nav.heatmap"),
      href: `/course/${courseId}`,
      key: "heatmap",
      show: true,
    },
    {
      label: t("nav.availability"),
      href: token ? `/course/${token}/availability` : "",
      key: "availability",
      show: !!token,
    },
    {
      label: t("nav.participants"),
      href: token ? `/course/${token}/participants` : "",
      key: "participants",
      show: !!token && !!isAdmin,
    },
    {
      label: t("nav.settings"),
      href: token ? `/course/${token}/settings` : "",
      key: "settings",
      show: !!token && !!isAdmin,
    },
  ];

  return (
    <nav className="border-b bg-background sticky top-0 z-10">
      <div className="max-w-6xl mx-auto px-4 md:px-8 flex items-center gap-6 h-14">
        <span className="font-semibold truncate">{courseName}</span>
        {email && (
          <span className="text-xs text-muted-foreground truncate hidden sm:block">
            {email}
          </span>
        )}
        <div className="ml-auto flex items-center gap-1">
          {links
            .filter((l) => l.show)
            .map((link) => (
              <Link
                key={link.key}
                href={link.href}
                className={cn(
                  "px-3 py-1.5 rounded-md text-sm font-medium transition-colors",
                  activePage === link.key
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted"
                )}
              >
                {link.label}
              </Link>
            ))}
          <LanguageToggle />
        </div>
      </div>
    </nav>
  );
}
