"use client";

import dynamic from "next/dynamic";

/**
 * Loads the Chinese headline font. Loaded separately so English and Bahasa Melayu readers never download its large
 * stylesheet. The layout adds it on Chinese pages; add it yourself only where Chinese is shown on another page.
 */
export const ChineseHeadlineFont = dynamic(() => import("./chinese-headline-font-styles"));
