/* cspell:disable */
import { useState, useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { Download, Search, Loader2, History, X, Calendar, CreditCard } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export default function Billing() {
  const { school } = useOutletContext();
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  // --- MODAL STATE ---
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  useEffect(() => {
    async function fetchStudents() {
      if (!school) return;
      const { data, error } = await supabase
        .from('students')
        .select('*')
        .eq('school_id', school.id)
        .neq('status', 'left') 
        .order('full_name');
      
      if (!error) setStudents(data);
      setLoading(false);
    }
    fetchStudents();
  }, [school]);

  // --- FETCH HISTORY FOR MODAL ---
  const handleViewHistory = async (student) => {
    setSelectedStudent(student);
    setHistoryLoading(true);
    setHistory([]);

    const { data, error } = await supabase
        .from('fee_transactions')
        .select('*')
        .eq('student_id', student.id)
        .order('created_at', { ascending: false });

    if (!error) setHistory(data);
    setHistoryLoading(false);
  };

  const closeHistory = () => {
      setSelectedStudent(null);
      setHistory([]);
  };

  // --- PDF GENERATOR (Specific to a Transaction) ---
  const generatePDF = (student, transaction) => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    
    // Colors
    const colorPrimary = [67, 56, 202]; // Indigo 700
    const colorTextMain = [30, 41, 59]; // Slate 800
    const colorTextLight = [100, 116, 139]; // Slate 500
    const colorAccent = [22, 163, 74];  // Green 600

    // Use Transaction Data
    const billingMonth = transaction.payment_month;
    const amountPaid = transaction.amount;
    const paymentDate = new Date(transaction.created_at).toLocaleDateString();
    const receiptNo = `REC-${new Date(transaction.created_at).getFullYear()}-${transaction.id.toString().slice(0, 4)}`;

    // 1. HEADER
    doc.setFillColor(...colorPrimary);
    doc.rect(0, 0, pageWidth, 45, 'F');

    doc.setFontSize(20);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(255, 255, 255);
    doc.text(school.name, 15, 20);

    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(226, 232, 240);
    
    const addressText = school.address || "Address not available";
    const splitAddress = doc.splitTextToSize(addressText, 100);
    doc.text(splitAddress, 15, 28);

    doc.setFontSize(24);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(255, 255, 255);
    doc.text("RECEIPT", pageWidth - 15, 25, { align: 'right' });
    
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`# ${receiptNo}`, pageWidth - 15, 33, { align: 'right' });

    // 2. INFO
    const startY = 65;

    // Left: Student
    doc.setFontSize(10);
    doc.setTextColor(...colorTextLight);
    doc.text("BILLED TO", 15, startY);

    doc.setFontSize(14);
    doc.setTextColor(...colorTextMain);
    doc.setFont("helvetica", "bold");
    doc.text(student.full_name, 15, startY + 8);

    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...colorTextMain);
    doc.text(`Class: ${student.class_grade}`, 15, startY + 15);
    doc.text(`Father: ${student.father_name || 'N/A'}`, 15, startY + 20);

    // Right: Details
    doc.setFontSize(10);
    doc.setTextColor(...colorTextLight);
    doc.text("PAYMENT DETAILS", pageWidth - 15, startY, { align: 'right' });

    doc.text("Date Paid:", pageWidth - 50, startY + 8);
    doc.setTextColor(...colorTextMain);
    doc.text(paymentDate, pageWidth - 15, startY + 8, { align: 'right' });

    doc.setTextColor(...colorTextLight);
    doc.text("Billing Month:", pageWidth - 50, startY + 15);
    doc.setTextColor(...colorTextMain);
    doc.setFont("helvetica", "bold");
    doc.text(billingMonth, pageWidth - 15, startY + 15, { align: 'right' });

    // 3. TABLE
    autoTable(doc, {
      startY: startY + 30,
      head: [['Description', 'Amount']],
      body: [
        [`Tuition Fee - ${billingMonth}`, `Rs. ${amountPaid}`],
      ],
      theme: 'striped',
      headStyles: { 
          fillColor: colorPrimary,
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          halign: 'left',
          cellPadding: 10
      },
      styles: { 
          fontSize: 11, 
          cellPadding: 10,
          textColor: colorTextMain,
          lineColor: [226, 232, 240]
      },
      columnStyles: {
          0: { cellWidth: 'auto' },
          1: { cellWidth: 50, halign: 'right', fontStyle: 'bold' }
      }
    });

    // 4. FOOTER
    const finalY = doc.lastAutoTable.finalY + 15;
    
    doc.setFontSize(14);
    doc.setTextColor(...colorTextMain);
    doc.text("Total Paid:", pageWidth - 70, finalY);
    
    doc.setFontSize(16);
    doc.setTextColor(...colorAccent);
    doc.setFont("helvetica", "bold");
    doc.text(`Rs. ${amountPaid}`, pageWidth - 15, finalY, { align: 'right' });

    doc.setDrawColor(200, 200, 200);
    doc.line(15, pageHeight - 40, pageWidth - 15, pageHeight - 40);

    doc.setFontSize(10);
    doc.setTextColor(...colorTextMain);
    doc.text("Authorized Signature", 15, pageHeight - 30);

    doc.setFontSize(10);
    doc.setTextColor(...colorTextLight);
    doc.text("Thank you for your business.", pageWidth - 15, pageHeight - 30, { align: 'right' });
    
    doc.save(`Receipt_${student.full_name}_${billingMonth}.pdf`);
  };

  const filteredStudents = students.filter(s => 
    s.full_name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6 relative">
      {/* Header & Search */}
      <div className="flex flex-col md:flex-row justify-between items-center gap-4">
        <div className="text-center md:text-left">
            <h1 className="text-2xl font-bold text-gray-900">Billing & Invoices</h1>
            <p className="text-gray-500 text-sm">Generate receipts for active students</p>
        </div>
        <div className="relative w-full md:w-auto">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
          <input 
            type="text" 
            placeholder="Search student..." 
            className="pl-9 pr-4 py-2 border rounded-lg focus:ring-primary focus:border-primary w-full md:w-64"
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-gray-500 flex justify-center"><Loader2 className="animate-spin" /></div>
        ) : (
          <div>
            <table className="w-full text-left">
              <thead className="bg-gray-50 border-b border-gray-100 text-xs uppercase text-gray-500 font-semibold">
                <tr>
                  <th className="p-3 md:px-6 md:py-4">Student Details</th>
                  <th className="p-3 md:px-6 md:py-4">Class</th>
                  <th className="p-3 md:px-6 md:py-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredStudents.map((student) => {
                  return (
                    <tr key={student.id} className="hover:bg-gray-50/50 transition">
                      <td className="p-3 md:px-6 md:py-4">
                        <div className="font-bold text-gray-900 text-sm md:text-base">{student.full_name}</div>
                        <div className="text-xs text-gray-500">Father: {student.father_name}</div>
                      </td>
                      <td className="p-3 md:px-6 md:py-4 text-sm text-gray-600">
                         {student.class_grade}
                      </td>
                      <td className="p-3 md:px-6 md:py-4 text-right">
                        <button 
                          onClick={() => handleViewHistory(student)}
                          className="inline-flex items-center gap-2 bg-indigo-50 border border-indigo-100 hover:bg-indigo-100 text-indigo-700 px-3 py-2 rounded-lg text-sm font-medium transition"
                          title="View History"
                        >
                          <History size={18} />
                          <span className="hidden md:inline">View History</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* --- HISTORY MODAL --- */}
      {selectedStudent && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
              <div className="bg-white w-full max-w-3xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
                  
                  {/* Modal Header */}
                  <div className="bg-indigo-700 p-6 flex justify-between items-center text-white shrink-0">
                      <div>
                          <h2 className="text-xl font-bold flex items-center gap-2">
                              <History size={24}/> Payment History
                          </h2>
                          <p className="text-indigo-200 text-sm mt-1">
                              {selectedStudent.full_name} • {selectedStudent.class_grade}
                          </p>
                      </div>
                      <button onClick={closeHistory} className="p-2 hover:bg-white/20 rounded-full transition">
                          <X size={24} />
                      </button>
                  </div>

                  {/* Modal Body */}
                  <div className="flex-1 overflow-y-auto p-4 md:p-6 bg-slate-50">
                      {historyLoading ? (
                          <div className="flex justify-center py-10 text-indigo-600"><Loader2 className="animate-spin" size={32}/></div>
                      ) : history.length === 0 ? (
                          <div className="text-center py-10 text-slate-400">
                              <CreditCard size={48} className="mx-auto mb-3 opacity-20"/>
                              <p>No payment records found for this student.</p>
                          </div>
                      ) : (
                          // FIX: Changed min-w-[500px] to min-w-125
                          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
                              <table className="w-full text-left text-sm min-w-125">
                                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-xs">
                                      <tr>
                                          <th className="p-3 md:p-4 whitespace-nowrap">Month</th>
                                          <th className="p-3 md:p-4 whitespace-nowrap">Date</th>
                                          <th className="p-3 md:p-4 text-right whitespace-nowrap">Amount</th>
                                          <th className="p-3 md:p-4 text-right whitespace-nowrap">Receipt</th>
                                      </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                      {history.map((tx) => (
                                          <tr key={tx.id} className="hover:bg-slate-50 transition">
                                              <td className="p-3 md:p-4 font-bold text-slate-800 flex items-center gap-2 whitespace-nowrap">
                                                  <Calendar size={14} className="text-indigo-400"/>
                                                  {tx.payment_month}
                                              </td>
                                              <td className="p-3 md:p-4 text-slate-500 whitespace-nowrap">
                                                  {new Date(tx.created_at).toLocaleDateString()}
                                              </td>
                                              <td className="p-3 md:p-4 text-right font-bold text-green-600 whitespace-nowrap">
                                                  ₹{tx.amount}
                                              </td>
                                              <td className="p-3 md:p-4 text-right whitespace-nowrap">
                                                  <button 
                                                      onClick={() => generatePDF(selectedStudent, tx)}
                                                      className="inline-flex items-center gap-2 bg-white border border-slate-200 hover:bg-indigo-50 hover:text-indigo-600 text-slate-600 px-3 py-1.5 rounded-lg text-xs font-bold transition shadow-sm"
                                                  >
                                                      <Download size={14} /> Download
                                                  </button>
                                              </td>
                                          </tr>
                                      ))}
                                  </tbody>
                              </table>
                          </div>
                      )}
                  </div>
              </div>
          </div>
      )}

    </div>
  );
}
