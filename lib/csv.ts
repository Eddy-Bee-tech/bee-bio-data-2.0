import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";

import type { SurveyRecord } from "@/shared/records";

export { recordsToCsv } from "@/shared/csv";
import { recordsToCsv } from "@/shared/csv";

/** Write a CSV and open the share sheet (web: triggers a download). */
export async function shareRecordsCsv(records: SurveyRecord[], projectName: string): Promise<string> {
  const csv = recordsToCsv(records);
  const safeName = projectName.replace(/[^\p{L}\p{N}_-]+/gu, "_").slice(0, 40) || "beebiodata";
  const fileName = `${safeName}_${new Date().toISOString().slice(0, 10)}.csv`;

  if (Platform.OS === "web") {
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return fileName;
  }

  const file = new File(Paths.cache, fileName);
  if (file.exists) file.delete();
  await file.create();
  await file.write(csv);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, {
      mimeType: "text/csv",
      dialogTitle: "ส่งออกข้อมูลสำรวจ",
      UTI: "public.comma-separated-values-text",
    });
  }
  return fileName;
}
