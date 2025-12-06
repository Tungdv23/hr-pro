import { useEffect, useMemo, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Select } from "./Select";
import { employeesService, type EmployeeApiResult } from "../../services/employeesService";
import { reportsService, type IncomeReport } from "../../services/reportsService";

const formatCurrency = (value: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(value);

const Header = () => (
  <div className="flex items-center justify-between mb-6">
    <h1 className="text-3xl font-bold tracking-tight text-gray-900">Báo cáo thu nhập năm</h1>
  </div>
);

type FilterBarProps = {
  year: string; setYear: (y: string) => void;
  employee: string; setEmployee: (e: string) => void;
  employeeList: Array<Pick<EmployeeApiResult, "id" | "name">>;
};

const FilterBar = ({ year, setYear, employee, setEmployee, employeeList }: FilterBarProps) => (
  <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
    <div>
      <label className="block text-sm font-medium mb-1">Năm</label>
      <Select value={year} onChange={(e) => setYear(e.target.value)}>
        <option value="2025">Năm 2025</option>
        <option value="2024">Năm 2024</option>
        <option value="2023">Năm 2023</option>
      </Select>
    </div>
    <div>
      <label className="block text-sm font-medium mb-1">Nhân viên</label>
      <Select
        value={employee}
        onChange={(e) => setEmployee(e.target.value)}
        disabled={employeeList.length === 0}
      >
        {employeeList.length === 0 && <option value="">Chưa có dữ liệu nhân viên</option>}
        {employeeList.map((emp) => (
          <option key={emp.id} value={emp.id}>{emp.name}</option>
        ))}
      </Select>
    </div>
  </div>
);

const IncomeChart = ({ data }: { data: Array<{ month: number; netIncome: number }> }) => (
  <div className="bg-white rounded-lg shadow-md p-6">
    <h2 className="text-xl font-semibold mb-4 text-gray-800">Lương thực nhận hàng tháng</h2>
    {data.length === 0 ? (
      <div className="flex h-48 items-center justify-center text-sm text-slate-400">
        Chưa có dữ liệu để hiển thị.
      </div>
    ) : (
      <div style={{ width: "100%", height: 300 }}>
        <ResponsiveContainer>
          <BarChart data={data} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="month" tickFormatter={(tick) => `T${tick}`} />
            <YAxis axisLine={false} tickLine={false} tickFormatter={(value) => `${value / 1000000}tr`} />
            <Tooltip formatter={(value: number) => [formatCurrency(value), "Thực nhận"]} />
            <Bar dataKey="netIncome" name="Lương thực nhận" fill="#3b82f6" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    )}
  </div>
);

const IncomeTable = ({ data }: { data: Array<{ month: number; baseSalary: number; netIncome: number; difference: number }> }) => (
  <div className="bg-white rounded-lg shadow-md border border-gray-200 overflow-hidden mt-6">
    {data.length === 0 ? (
      <div className="py-10 text-center text-sm text-slate-400">
        Chưa có dữ liệu bảng lương để hiển thị.
      </div>
    ) : (
      <table className="min-w-full text-left">
        <thead className="bg-gray-50 border-b border-gray-200">
          <tr>
            {["Tháng", "Lương cơ bản", "Lương thực nhận", "Chênh lệch"].map((head) => (
              <th key={head} className="px-4 py-3 text-sm text-black font-medium">{head}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row) => (
            <tr key={row.month} className="border-t border-gray-200 hover:bg-gray-50">
              <td className="px-4 py-3 text-black font-medium">Tháng {row.month}</td>
              <td className="px-4 py-3 text-black">{formatCurrency(row.baseSalary)}</td>
              <td className="px-4 py-3 text-black font-semibold">{formatCurrency(row.netIncome)}</td>
              <td className={`px-4 py-3 font-medium ${row.difference > 0 ? "text-green-600" : "text-red-600"}`}>
                {formatCurrency(row.difference)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    )}
  </div>
);

const SummaryCard = ({ summary, year }: { summary: { total: number; average: number }, year: string }) => (
  <div className="bg-white rounded-lg shadow-md p-6 space-y-4">
    <h3 className="font-semibold text-gray-600">Tổng thu nhập năm {year}</h3>
    <p className="text-3xl font-bold text-gray-900">{formatCurrency(summary.total ?? 0)}</p>
    <p className="text-sm text-gray-500">Thu nhập trung bình tháng: {formatCurrency(summary.average ?? 0)}</p>
    <div className="flex items-center gap-2">
      <span className="px-2 py-1 text-sm font-bold bg-slate-100 text-slate-600 rounded-full">
        0%
      </span>
      <span className="text-sm text-gray-500">Chưa có dữ liệu so sánh</span>
    </div>
    <div className="flex h-20 items-center justify-center rounded-lg border border-dashed border-slate-200 text-xs text-slate-400">
      Chưa có dữ liệu xu hướng
    </div>
  </div>
);

export default function IncomeReportPage() {
  const [employeeList, setEmployeeList] = useState<Array<Pick<EmployeeApiResult, "id" | "name">>>([]);
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [employee, setEmployee] = useState<string>("");
  const [report, setReport] = useState<IncomeReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchEmployees = async () => {
      try {
        const list = await employeesService.list();
        setEmployeeList(list.map((emp) => ({ id: emp.id, name: emp.name })));
        if (list.length > 0) {
          setEmployee(list[0].id);
        }
      } catch (err) {
        setError("Không tải được danh sách nhân viên. Vui lòng kiểm tra API.");
      }
    };
    fetchEmployees();
  }, []);

  useEffect(() => {
    const fetchReport = async () => {
      if (!employee) {
        setReport(null);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const data = await reportsService.getEmployeeIncomeReport(employee, Number(year));
        setReport(data);
      } catch (err) {
        setError("Không tải được báo cáo thu nhập. Vui lòng thử lại.");
        setReport(null);
      } finally {
        setLoading(false);
      }
    };
    fetchReport();
  }, [employee, year]);

  const currentData = useMemo(() => {
    if (!report) {
      return { summary: { total: 0, average: 0 }, details: [] as IncomeReport["details"] };
    }
    const sorted = [...report.details].sort((a, b) => a.month - b.month);
    return {
      summary: {
        total: report.summary.totalIncome,
        average: report.summary.averageIncome,
      },
      details: sorted,
    };
  }, [report]);

  if (loading) {
    return (
      <div className="p-6 bg-gray-50 min-h-screen flex items-center justify-center">
        <p className="text-lg font-semibold text-blue-600">Đang tải báo cáo thu nhập...</p>
      </div>
    );
  }

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      <div className="max-w-7xl mx-auto">
        <Header />
        <FilterBar
          year={year}
          setYear={setYear}
          employee={employee}
          setEmployee={setEmployee}
          employeeList={employeeList}
        />

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <main className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <IncomeChart data={currentData.details} />
            <IncomeTable data={currentData.details} />
          </div>
          <div className="lg:col-span-1">
            <SummaryCard summary={currentData.summary} year={year} />
          </div>
        </main>

        <footer className="mt-8 border-t border-gray-200 pt-6 text-sm text-gray-500">
          Dữ liệu lấy từ API payroll thực tế; mỗi tháng gọi /api/payroll-report và tổng hợp trên frontend.
        </footer>
      </div>
    </div>
  );
}
