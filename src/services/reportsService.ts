import { payrollService, type PayrollReportEntry } from "./payrollService";

export type IncomeReportRow = {
  month: number;
  baseSalary: number;
  netIncome: number;
  difference: number;
  totalHours: number;
  overtimeHours: number;
  overtimePay: number;
};

export type IncomeReport = {
  summary: {
    year: number;
    totalIncome: number;
    averageIncome: number;
  };
  details: IncomeReportRow[];
};

const normalizeEntry = (
  month: number,
  entry?: PayrollReportEntry
): IncomeReportRow => {
  if (!entry) {
    return {
      month,
      baseSalary: 0,
      netIncome: 0,
      difference: 0,
      totalHours: 0,
      overtimeHours: 0,
      overtimePay: 0,
    };
  }
  const baseSalary = entry.baseSalary ?? 0;
  const netIncome = entry.finalSalary ?? 0;

  return {
    month,
    baseSalary,
    netIncome,
    difference: netIncome - baseSalary,
    totalHours: entry.totalHours ?? 0,
    overtimeHours: entry.overtimeHours ?? 0,
    overtimePay: entry.overtimePay ?? 0,
  };
};

export const reportsService = {
  /**
   * Lấy báo cáo thu nhập của 1 nhân viên trong 1 năm.
   * Gọi API payroll-report cho từng tháng rồi tổng hợp lại.
   */
  getEmployeeIncomeReport: async (
    employeeId: string,
    year: number
  ): Promise<IncomeReport> => {
    if (!employeeId) {
      throw new Error("employeeId is required");
    }

    const months = Array.from({ length: 12 }, (_, i) => i + 1);

    // Gọi song song từng tháng; nếu một tháng lỗi thì rỗng để không chặn toàn bộ.
    const monthlyReports = await Promise.all(
      months.map(async (month) => {
        try {
          return await payrollService.listReport(month, year);
        } catch (error) {
          console.warn(`Không thể tải payroll tháng ${month}/${year}`, error);
          return [] as PayrollReportEntry[];
        }
      })
    );

    const details = monthlyReports.map((report, idx) => {
      const month = months[idx];
      const matched = report.find(
        (item) => String(item.employeeId) === String(employeeId)
      );
      return normalizeEntry(month, matched);
    });

    const totalIncome = details.reduce((sum, item) => sum + item.netIncome, 0);
    const averageIncome = details.length ? totalIncome / details.length : 0;

    return {
      summary: {
        year,
        totalIncome,
        averageIncome,
      },
      details,
    };
  },
};
