/* cspell:disable */
import { useState, useEffect, useCallback } from 'react';
import { useOutletContext } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { Search, Loader2, Trophy, AlertCircle, Download, ChevronDown, ChevronUp } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export default function ClassResults() {
  const { school } = useOutletContext();
  const [loading, setLoading] = useState(false);
  const [selectedClass, setSelectedClass] = useState('Class 1');
  const [studentsData, setStudentsData] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  
  const [expandedStudentId, setExpandedStudentId] = useState(null);

  const classes = Array.from({ length: 10 }, (_, i) => `Class ${i + 1}`);

  const fetchClassData = useCallback(async () => {
    if (!school) return;
    setLoading(true);

    try {
      // 1. Get Students
      const { data: students, error: studentError } = await supabase
        .from('students')
        .select('id, full_name, roll_no, class_grade')
        .eq('school_id', school.id)
        .eq('class_grade', selectedClass)
        .eq('status', 'active')
        .order('full_name');

      if (studentError) throw studentError;

      // 2. Get All Results for these students
      // We fetch ALL results, then filter in JS to find the LATEST one per student
      const { data: results, error: resultError } = await supabase
        .from('exam_results')
        .select('*')
        .in('student_id', students.map(s => s.id))
        .order('created_at', { ascending: false }); // Newest first from DB

      if (resultError) throw resultError;

      // 3. Process Data & Merge
      const merged = students.map(student => {
        // Find the LATEST result for this specific student
        // Since we ordered by created_at desc in SQL, the first match is the latest
        const latestResult = results.find(r => r.student_id === student.id);
        
        let subjects = [];
        let totalObtained = 0;
        let grandTotal = 0;
        let status = 'PENDING';
        let percentage = 0;
        let examName = 'N/A';
        let examDate = null;

        if (latestResult && latestResult.result_data) {
          examName = latestResult.exam_name;
          examDate = latestResult.created_at;
          subjects = latestResult.result_data.subjects || [];
          const passMark = latestResult.result_data.pass_marks || 33;
          
          totalObtained = subjects.reduce((sum, s) => sum + (parseFloat(s.obtained) || 0), 0);
          grandTotal = subjects.reduce((sum, s) => sum + (parseFloat(s.total) || 0), 0);
          
          const isFail = subjects.some(s => (parseFloat(s.obtained) || 0) < passMark);
          status = subjects.length === 0 ? 'PENDING' : isFail ? 'FAIL' : 'PASS';
          
          if (grandTotal > 0) percentage = parseFloat(((totalObtained / grandTotal) * 100).toFixed(1));
        }

        return { 
            ...student, 
            subjects, 
            totalObtained, 
            grandTotal, 
            percentage, 
            status,
            examName,
            examDate
        };
      });

      // 4. SORT BY PERCENTAGE DESCENDING (Topper First)
      // If percentages are equal, sort by Name
      merged.sort((a, b) => {
          if (b.percentage !== a.percentage) {
              return b.percentage - a.percentage; // Higher % first
          }
          return a.full_name.localeCompare(b.full_name); // Alphabetical tie-breaker
      });

      setStudentsData(merged);

    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [school, selectedClass]);

  useEffect(() => {
    fetchClassData();
  }, [fetchClassData]);

  // --- MODERN PDF GENERATION ---
  const handleDownloadPDF = () => {
    const doc = new jsPDF('landscape');
    const pageWidth = doc.internal.pageSize.getWidth();
    
    // Theme Colors
    const colorPrimary = [67, 56, 202]; // Indigo 700

    // 1. Header (Indigo Background)
    doc.setFillColor(...colorPrimary);
    doc.rect(0, 0, pageWidth, 40, 'F');

    // School Name (White, Centered, Large)
    doc.setFontSize(22);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(255, 255, 255);
    doc.text(school.name, pageWidth / 2, 18, { align: 'center' });

    // Address (White, Centered, Small)
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    const address = school.address || "Address not available";
    doc.text(address, pageWidth / 2, 26, { align: 'center' });

    // Document Title (Just below header)
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(50, 50, 50);
    doc.text(`${selectedClass} - RANK LIST`, pageWidth / 2, 50, { align: 'center' });
    
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 100, 100);
    doc.text(`Generated on: ${new Date().toLocaleDateString()}`, pageWidth / 2, 56, { align: 'center' });

    // 2. Table Data Preparation
    const allSubjects = [...new Set(studentsData.flatMap(s => s.subjects.map(sub => sub.name)))].sort();

    const tableHead = [['Rank', 'Student Name', 'Exam Name', ...allSubjects, 'Total', '%', 'Status']];
    
    const tableBody = filteredList.map((s, index) => {
      const marks = allSubjects.map(subName => {
        const subject = s.subjects.find(sub => sub.name === subName);
        return subject ? subject.obtained : '-';
      });
      return [
        index + 1, // Rank
        s.full_name,
        s.examName,
        ...marks,
        `${s.totalObtained}/${s.grandTotal}`,
        `${s.percentage}%`,
        s.status
      ];
    });

    // 3. Auto Table
    autoTable(doc, {
      startY: 62,
      head: tableHead,
      body: tableBody,
      theme: 'striped',
      headStyles: { 
          fillColor: colorPrimary,
          textColor: 255,
          fontStyle: 'bold',
          halign: 'center'
      },
      styles: { 
          fontSize: 9, 
          cellPadding: 3, 
          halign: 'center',
          textColor: [50, 50, 50]
      },
      columnStyles: {
          0: { fontStyle: 'bold', cellWidth: 15 }, // Rank
          1: { halign: 'left', fontStyle: 'bold', cellWidth: 40 } // Name
      },
      alternateRowStyles: {
          fillColor: [245, 247, 250]
      }
    });

    // Footer
    const pageHeight = doc.internal.pageSize.getHeight();
    doc.setFontSize(8);
    doc.setTextColor(150, 150, 150);
    doc.text("Computer Generated Report", 14, pageHeight - 10);
    doc.text(`Page 1`, pageWidth - 20, pageHeight - 10);

    doc.save(`${selectedClass}_RankList.pdf`);
  };

  const toggleExpand = (id) => {
    setExpandedStudentId(expandedStudentId === id ? null : id);
  };

  const filteredList = studentsData.filter(s => 
    s.full_name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const allSubjectNames = [...new Set(studentsData.flatMap(s => s.subjects.map(sub => sub.name)))].sort();

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row justify-between items-center gap-4">
        <div>
            <h1 className="text-2xl font-bold text-slate-800">Class Results (Rank Wise)</h1>
            <p className="text-slate-500 text-sm">Showing latest exam results sorted by percentage</p>
        </div>
        <div className="flex gap-2 w-full md:w-auto">
            <div className="relative flex-1 md:w-64">
                <span className="absolute left-3 top-2.5 text-slate-400"><Search size={18}/></span>
                <input 
                    type="text" 
                    placeholder="Search..." 
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
            </div>
            <button 
                onClick={handleDownloadPDF} 
                className="bg-indigo-600 text-white px-4 py-2 rounded-lg font-bold shadow-md hover:bg-indigo-700 transition flex items-center gap-2 text-sm whitespace-nowrap"
            >
                <Download size={18} /> <span className="hidden sm:inline">PDF</span>
            </button>
        </div>
      </div>

      {/* Class Selector */}
      <div className="flex overflow-x-auto pb-2 gap-2 scrollbar-hide w-full border-b border-slate-200">
        {classes.map((cls) => (
          <button
            key={cls}
            onClick={() => setSelectedClass(cls)}
            className={`px-4 py-2 text-sm font-bold whitespace-nowrap transition-colors border-b-2 ${
              selectedClass === cls 
                ? 'border-indigo-600 text-indigo-600' 
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {cls}
          </button>
        ))}
      </div>

      {loading ? (
          <div className="p-12 text-center text-slate-400 flex justify-center items-center gap-2">
            <Loader2 className="animate-spin" /> Loading Ranks...
          </div>
      ) : filteredList.length === 0 ? (
          <div className="p-12 text-center text-slate-400 border-2 border-dashed border-slate-200 rounded-xl">No students found.</div>
      ) : (
          <>
            {/* --- DESKTOP VIEW (Table) --- */}
            <div className="hidden md:block bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm whitespace-nowrap">
                        <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase font-bold text-slate-500">
                            <tr>
                                <th className="px-4 py-4 text-center w-16">S.No</th>
                                <th className="px-6 py-4 sticky left-0 bg-slate-50 z-10 w-48 shadow-sm">Student Name</th>
                                <th className="px-4 py-4 text-slate-400">Exam Name</th>
                                {allSubjectNames.map(subj => <th key={subj} className="px-4 py-4 text-center">{subj}</th>)}
                                <th className="px-6 py-4 text-center bg-slate-50/50">Total</th>
                                <th className="px-6 py-4 text-center bg-slate-50/50">%</th>
                                <th className="px-6 py-4 text-center">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {filteredList.map((student, index) => (
                                <tr key={student.id} className="hover:bg-slate-50 transition-colors">
                                    {/* S.No (Rank) */}
                                    <td className="px-4 py-4 text-center font-bold text-slate-500">
                                        {index + 1}
                                        {index === 0 && <span className="ml-1 text-yellow-500">👑</span>}
                                    </td>
                                    
                                    <td className="px-6 py-4 font-bold text-slate-800 sticky left-0 bg-white z-10 shadow-sm border-r border-slate-100">
                                        {student.full_name}
                                    </td>
                                    
                                    <td className="px-4 py-4 text-xs text-slate-500">
                                        {student.examName}
                                        {student.examDate && <div className='text-[10px] text-slate-400'>{new Date(student.examDate).toLocaleDateString()}</div>}
                                    </td>

                                    {allSubjectNames.map(subjName => {
                                        const subjectData = student.subjects.find(s => s.name === subjName);
                                        return <td key={subjName} className="px-4 py-4 text-center">{subjectData ? <span className="font-medium text-slate-700">{subjectData.obtained}</span> : <span className="text-slate-300">-</span>}</td>;
                                    })}
                                    
                                    <td className="px-6 py-4 text-center font-bold text-slate-800 bg-slate-50/30">
                                        {student.totalObtained} <span className="text-xs text-slate-400 font-normal">/ {student.grandTotal}</span>
                                    </td>
                                    <td className="px-6 py-4 text-center font-bold text-blue-600 bg-slate-50/30">
                                        {student.percentage}%
                                    </td>
                                    <td className="px-6 py-4 text-center">
                                        {student.status === 'PASS' && <span className="inline-flex items-center gap-1 bg-green-100 text-green-700 px-2 py-1 rounded text-xs font-bold"><Trophy size={12}/> PASS</span>}
                                        {student.status === 'FAIL' && <span className="inline-flex items-center gap-1 bg-red-100 text-red-700 px-2 py-1 rounded text-xs font-bold"><AlertCircle size={12}/> FAIL</span>}
                                        {student.status === 'PENDING' && <span className="text-slate-400 text-xs">No Data</span>}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* --- MOBILE VIEW (Responsive Cards) --- */}
            <div className="md:hidden space-y-4">
                {filteredList.map((student, index) => (
                    <div key={student.id} className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden relative">
                        {/* Rank Badge */}
                        <div className="absolute top-0 left-0 bg-slate-800 text-white text-[10px] font-bold px-2 py-1 rounded-br-lg z-10">
                            #{index + 1}
                        </div>

                        <div 
                            onClick={() => toggleExpand(student.id)}
                            className="p-4 pl-10 flex justify-between items-center cursor-pointer hover:bg-slate-50 transition"
                        >
                            <div>
                                <h3 className="font-bold text-slate-900 text-lg flex items-center gap-2">
                                    {student.full_name} 
                                    {index === 0 && <span className="text-lg">👑</span>}
                                </h3>
                                <div className="text-xs text-slate-500 mb-1">{student.examName}</div>
                                <div className="flex items-center gap-2 mt-1">
                                    <span className={`text-xs font-bold px-2 py-0.5 rounded ${student.status === 'PASS' ? 'bg-green-100 text-green-700' : student.status === 'FAIL' ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-500'}`}>
                                        {student.status}
                                    </span>
                                    <span className="text-xs text-slate-500 font-medium">
                                        {student.percentage}% ({student.totalObtained}/{student.grandTotal})
                                    </span>
                                </div>
                            </div>
                            <div className="text-slate-400">
                                {expandedStudentId === student.id ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                            </div>
                        </div>

                        {/* Expanded Details */}
                        {expandedStudentId === student.id && (
                            <div className="bg-slate-50 p-4 border-t border-slate-100 animate-in slide-in-from-top-2">
                                <h4 className="text-xs font-bold text-slate-400 uppercase mb-2">Subject Breakdown</h4>
                                {student.subjects.length > 0 ? (
                                    <div className="grid grid-cols-2 gap-2">
                                        {student.subjects.map((sub, idx) => (
                                            <div key={idx} className="bg-white p-2 rounded border border-slate-200 flex justify-between items-center text-sm">
                                                <span className="font-medium text-slate-700 truncate mr-2">{sub.name}</span>
                                                <span className="font-bold text-slate-900">{sub.obtained}<span className="text-slate-400 font-normal text-xs">/{sub.total}</span></span>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="text-sm text-slate-400 italic">No marks recorded yet.</p>
                                )}
                            </div>
                        )}
                    </div>
                ))}
            </div>
          </>
      )}
    </div>
  );
}
