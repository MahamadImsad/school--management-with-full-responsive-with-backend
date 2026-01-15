/* cspell:disable */
import { useState, useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { FileText, Download, Search, Loader2 } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export default function Billing() {
  const { school } = useOutletContext();
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    async function fetchStudents() {
      if (!school) return;
      const { data, error } = await supabase
        .from('students')
        .select('*')
        .eq('school_id', school.id)
        .neq('status', 'left') // Don't show archived students
        .order('full_name');
      
      if (!error) setStudents(data);
      setLoading(false);
    }
    fetchStudents();
  }, [school]);

  const generatePDF = (student) => {
    const doc = new jsPDF();
    const pendingAmount = student.fee_total - student.fee_paid;
    const status = pendingAmount > 0 ? "UNPAID / PARTIAL" : "PAID";

    // 1. Header
    doc.setFontSize(22);
    doc.setTextColor(40, 40, 40);
    doc.text(school.name, 14, 20);
    
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(school.address || "Address not available", 14, 26);
    doc.text("School Management Invoice", 14, 32);
    const date = new Date().toLocaleDateString();
    doc.text(`Date: ${date}`, 14, 38);

    // 2. Student Details
    doc.setDrawColor(200);
    doc.setFillColor(245, 247, 250);
    doc.rect(14, 45, 182, 35, 'F');
    
    doc.setFontSize(12);
    doc.setTextColor(0);
    doc.text("Bill To:", 20, 55);
    doc.setFontSize(11);
    doc.setTextColor(60);
    doc.text(`Name: ${student.full_name}`, 20, 62);
    doc.text(`Class: ${student.class_grade}`, 20, 68);
    doc.text(`Roll No: ${student.roll_no || 'N/A'}`, 20, 74);

    doc.text(`Guardian: ${student.guardian_name || 'N/A'}`, 120, 62);
    doc.text(`Contact: ${student.guardian_contact || 'N/A'}`, 120, 68);

    // 3. Table
    autoTable(doc, {
      startY: 90,
      head: [['Description', 'Amount (Rs.)']],
      body: [
        ['Total Annual/Term Fee', student.fee_total],
        ['Amount Paid So Far', student.fee_paid],
        ['Balance Due', pendingAmount]
      ],
      theme: 'grid',
      headStyles: { fillColor: [79, 70, 229] },
      styles: { fontSize: 12, cellPadding: 5 },
    });

    // 4. Status
    const finalY = doc.lastAutoTable.finalY + 10;
    doc.setFontSize(14);
    if(pendingAmount > 0) doc.setTextColor(220, 38, 38);
    else doc.setTextColor(22, 163, 74);
    
    doc.text(`Status: ${status}`, 14, finalY);
    doc.setFontSize(10);
    doc.setTextColor(150);
    doc.text("This is a computer generated invoice.", 14, finalY + 20);

    doc.save(`Invoice_${student.full_name.replace(/\s+/g, '_')}.pdf`);
  };

  const filteredStudents = students.filter(s => 
    s.full_name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header & Search */}
      <div className="flex flex-col md:flex-row justify-between items-center gap-4">
        <div className="text-center md:text-left">
            <h1 className="text-2xl font-bold text-gray-900">Billing & Invoices</h1>
            <p className="text-gray-500 text-sm">Generate invoices for active students</p>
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
            {/* Standard HTML Table but styled to fit mobile */}
            <table className="w-full text-left">
              <thead className="bg-gray-50 border-b border-gray-100 text-xs uppercase text-gray-500 font-semibold">
                <tr>
                  <th className="p-3 md:px-6 md:py-4">Student Details</th>
                  <th className="p-3 md:px-6 md:py-4">Status</th>
                  <th className="p-3 md:px-6 md:py-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredStudents.map((student) => {
                  const due = student.fee_total - student.fee_paid;
                  return (
                    <tr key={student.id} className="hover:bg-gray-50/50 transition">
                      
                      {/* Name & Class merged for space */}
                      <td className="p-3 md:px-6 md:py-4">
                        <div className="font-bold text-gray-900 text-sm md:text-base">{student.full_name}</div>
                        <div className="text-xs text-gray-500">{student.class_grade}</div>
                      </td>

                      {/* Fee Status */}
                      <td className="p-3 md:px-6 md:py-4">
                        {due > 0 ? (
                          <div className="text-red-600 bg-red-50 px-2 py-1 rounded text-[10px] md:text-xs font-bold inline-block">
                            Due: ₹{due}
                          </div>
                        ) : (
                          <div className="text-green-600 bg-green-50 px-2 py-1 rounded text-[10px] md:text-xs font-bold inline-block">
                            Paid Full
                          </div>
                        )}
                      </td>

                      {/* Action Button */}
                      <td className="p-3 md:px-6 md:py-4 text-right">
                        <button 
                          onClick={() => generatePDF(student)}
                          className="inline-flex items-center gap-2 bg-indigo-50 border border-indigo-100 hover:bg-indigo-100 text-indigo-700 px-3 py-2 rounded-lg text-sm font-medium transition"
                          title="Generate Invoice"
                        >
                          <Download size={18} />
                          {/* Text hidden on mobile, visible on desktop */}
                          <span className="hidden md:inline">Invoice</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {filteredStudents.length === 0 && (
                    <tr>
                        <td colSpan="3" className="p-8 text-center text-slate-400">No students found.</td>
                    </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}