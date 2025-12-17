"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface Student {
  student_id: string;
  student_name: string;
  required_subject: string;
  grade: string;
  location_lat: number;
  location_long: number;
}

interface Tutor {
  tutor_name: string;
  subject: string;
  rating: number;
  hourly_rate: number;
  location_lat?: number;
  location_long?: number;
  location_lat_tutor?: number;
  location_long_tutor?: number;
  distance?: number;
}

export default function MatchTutorsPage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [tutors, setTutors] = useState<Tutor[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [activeTab, setActiveTab] = useState("upload");
  const [showOverlay, setShowOverlay] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [matchedTutors, setMatchedTutors] = useState<Tutor[]>([]);

  const [newStudent, setNewStudent] = useState({
    name: "",
    subject: "",
    grade: "",
    lat: "",
    long: "",
  });

  const parseCSV = (text: string) => {
    const lines = text.split('\n').filter(line => line.trim() !== '');
    if (lines.length === 0) return [];
    const headers = lines[0].split(',').map(h => h.trim());
    return lines.slice(1).map(line => {
      const values = line.split(',');
      const entry: any = {};
      headers.forEach((header, index) => {
        let val: any = values[index] ? values[index].trim() : '';
        if (!isNaN(val as any) && val !== '') val = parseFloat(val);
        entry[header] = val;
      });
      return entry;
    });
  };

  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    if (!lat1 || !lon1 || !lat2 || !lon2) return Infinity;
    const R = 6371;
    const dLat = (lat2 - lat1) * (Math.PI / 180);
    const dLon = (lon2 - lon1) * (Math.PI / 180);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return parseFloat((R * c).toFixed(2));
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, type: "students" | "tutors") => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      const data = parseCSV(text);
      if (type === "students") {
        setStudents((prev) => [...prev, ...data]);
      } else {
        setTutors((prev) => [...prev, ...data]);
      }
    };
    reader.readAsText(file);
  };

  const getLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setNewStudent((prev) => ({
            ...prev,
            lat: position.coords.latitude.toString(),
            long: position.coords.longitude.toString(),
          }));
        },
        (error) => {
          console.error("Geolocation error:", error);
          setNewStudent((prev) => ({
            ...prev,
            lat: "25.594",
            long: "85.137",
          }));
        },
        { timeout: 5000 }
      );
    }
  };

  const handleAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStudent.name || !newStudent.subject || !newStudent.lat || !newStudent.long) {
      alert("Fill in all the fields.");
      return;
    }

    const newId = `MANUAL_${Date.now()}`;
    const studentObj: Student = {
      student_id: newId,
      student_name: newStudent.name,
      required_subject: newStudent.subject,
      grade: newStudent.grade || "N/A",
      location_lat: parseFloat(newStudent.lat),
      location_long: parseFloat(newStudent.long),
    };

    setStudents((prev) => [studentObj, ...prev]);
    setNewStudent({ name: "", subject: "", grade: "", lat: "", long: "" });
    handleMatchButton();
  };

  const handleMatchButton = () => {
    if (students.length === 0) {
      alert("You haven't loaded any student data yet.");
      return;
    }
    if (tutors.length === 0) {
      alert("You need tutors to match with. Load the tutor CSV.");
      return;
    }

    setActiveTab("dashboard");
    setSearchQuery("");
    setShowOverlay(true);
  };

  const selectStudent = (studentId: string) => {
    setShowOverlay(false);
    setSelectedStudentId(studentId);
    setIsLoading(true);

    setTimeout(() => {
      displayRecommendations(studentId);
      setIsLoading(false);
    }, 2000);
  };

  const displayRecommendations = (studentId: string) => {
    const currentStudent = students.find((s) => s.student_id === studentId);
    if (!currentStudent) return;

    const subjectMatches = tutors.filter(
      (t) =>
        t.subject &&
        currentStudent.required_subject &&
        (t.subject.toLowerCase().includes(currentStudent.required_subject.toLowerCase()) ||
        currentStudent.required_subject.toLowerCase().includes(t.subject.toLowerCase()))
    );

    const scoredTutors = subjectMatches.map((tutor) => {
      const latTutor = tutor.location_lat || tutor.location_lat_tutor;
      const longTutor = tutor.location_long || tutor.location_long_tutor;

      const dist = calculateDistance(
        currentStudent.location_lat,
        currentStudent.location_long,
        latTutor!,
        longTutor!
      );

      return { ...tutor, distance: dist };
    });

    scoredTutors.sort((a, b) => a.distance! - b.distance!);
    setMatchedTutors(scoredTutors);
  };

  const filteredStudents = students.filter((s) =>
    s.student_name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const currentStudent = students.find((s) => s.student_id === selectedStudentId);

  return (
    <div className="min-h-screen bg-slate-50 pt-20">
      <header className="bg-indigo-600 text-white p-6 shadow-lg fixed top-16 left-0 right-0 z-40">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="text-2xl">🧭</span>
            <h1 className="text-2xl font-bold tracking-tight">
              TutorConnect <span className="text-indigo-200 font-light">Proximity</span>
            </h1>
          </div>
          <div className="flex gap-2">
            <Button
              onClick={() => setActiveTab("upload")}
              variant={activeTab === "upload" ? "secondary" : "ghost"}
              className={activeTab === "upload" ? "bg-white text-indigo-700" : "text-white"}
            >
              📤 Load Data
            </Button>
            <Button
              onClick={() => setActiveTab("add-student")}
              variant={activeTab === "add-student" ? "secondary" : "ghost"}
              className={activeTab === "add-student" ? "bg-white text-indigo-700" : "text-white"}
            >
              ➕ Add Student
            </Button>
            <Button
              onClick={() => setActiveTab("dashboard")}
              variant={activeTab === "dashboard" ? "secondary" : "ghost"}
              className={activeTab === "dashboard" ? "bg-white text-indigo-700" : "text-white"}
            >
              🔍 Find Tutors
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-6 mt-32">
        {activeTab === "upload" && (
          <Card className="max-w-2xl mx-auto">
            <CardHeader>
              <CardTitle className="text-center">Initialize Data 📂</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="p-6 border-2 border-dashed rounded-xl border-slate-300 hover:border-indigo-400 transition-colors text-center">
                  <span className="text-4xl block mb-2">👤</span>
                  <label className="block">
                    <span className="bg-indigo-600 text-white px-3 py-1 rounded text-sm cursor-pointer hover:bg-indigo-700 transition">
                      Load Students
                    </span>
                    <input
                      type="file"
                      accept=".csv"
                      className="hidden"
                      onChange={(e) => handleFileUpload(e, "students")}
                    />
                  </label>
                  <p className="mt-2 text-xs text-slate-500">{students.length} Loaded</p>
                </div>
                <div className="p-6 border-2 border-dashed rounded-xl border-slate-300 hover:border-indigo-400 transition-colors text-center">
                  <span className="text-4xl block mb-2">📖</span>
                  <label className="block">
                    <span className="bg-indigo-600 text-white px-3 py-1 rounded text-sm cursor-pointer hover:bg-indigo-700 transition">
                      Load Tutors
                    </span>
                    <input
                      type="file"
                      accept=".csv"
                      className="hidden"
                      onChange={(e) => handleFileUpload(e, "tutors")}
                    />
                  </label>
                  <p className="mt-2 text-xs text-slate-500">{tutors.length} Loaded</p>
                </div>
              </div>

              <Button onClick={handleMatchButton} className="w-full bg-green-600 hover:bg-green-700">
                Match Tutors
              </Button>
              <p className="text-slate-400 text-xs mt-3 text-center">Upload your CSVs first, then click match!</p>
            </CardContent>
          </Card>
        )}

        {activeTab === "add-student" && (
          <Card className="max-w-xl mx-auto">
            <CardHeader className="bg-indigo-50">
              <CardTitle className="text-indigo-900">👤 Add New Student</CardTitle>
              <p className="text-indigo-600 text-sm">Manually register a student for matching.</p>
            </CardHeader>
            <CardContent className="p-6">
              <form onSubmit={handleAddStudent} className="space-y-5">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Student Name</label>
                  <input
                    type="text"
                    value={newStudent.name}
                    onChange={(e) => setNewStudent({ ...newStudent, name: e.target.value })}
                    className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                    placeholder="e.g. Rahul Verma"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Subject Needed</label>
                    <input
                      type="text"
                      value={newStudent.subject}
                      onChange={(e) => setNewStudent({ ...newStudent, subject: e.target.value })}
                      className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                      placeholder="e.g. Physics"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Grade (Optional)</label>
                    <input
                      type="text"
                      value={newStudent.grade}
                      onChange={(e) => setNewStudent({ ...newStudent, grade: e.target.value })}
                      className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                      placeholder="e.g. 10"
                    />
                  </div>
                </div>

                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <div className="flex justify-between items-center mb-2">
                    <label className="block text-sm font-medium text-slate-700">Location</label>
                    <Button
                      type="button"
                      onClick={getLocation}
                      size="sm"
                      variant="outline"
                      className="text-xs"
                    >
                      🎯 Detect My Location
                    </Button>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <input
                      type="number"
                      step="any"
                      value={newStudent.lat}
                      onChange={(e) => setNewStudent({ ...newStudent, lat: e.target.value })}
                      className="w-full p-2 border border-slate-300 rounded-lg text-sm"
                      placeholder="Latitude"
                    />
                    <input
                      type="number"
                      step="any"
                      value={newStudent.long}
                      onChange={(e) => setNewStudent({ ...newStudent, long: e.target.value })}
                      className="w-full p-2 border border-slate-300 rounded-lg text-sm"
                      placeholder="Longitude"
                    />
                  </div>
                </div>

                <Button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-700">
                  💾 Save & Find Tutors
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        {activeTab === "dashboard" && (
          <div className="relative min-h-[70vh]">
            {showOverlay && (
              <div className="fixed inset-0 z-50 flex items-start pt-20 justify-center bg-slate-50/90 backdrop-blur-sm">
                <Card className="w-full max-w-lg max-h-[70vh] flex flex-col">
                  <CardHeader>
                    <CardTitle className="text-center">Select a Student</CardTitle>
                    <p className="text-center text-slate-500 text-sm">Who are we matching tutors for today?</p>
                  </CardHeader>
                  <CardContent className="flex-1 overflow-hidden flex flex-col">
                    <div className="mb-4 relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">🔍</span>
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search by name..."
                        className="w-full pl-10 pr-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none"
                      />
                    </div>

                    <div className="space-y-2 overflow-y-auto flex-1">
                      {filteredStudents.map((student) => (
                        <button
                          key={student.student_id}
                          onClick={() => selectStudent(student.student_id)}
                          className="w-full text-left p-4 rounded-xl border border-slate-200 hover:border-indigo-500 hover:bg-indigo-50 transition-all"
                        >
                          <div className="font-bold text-slate-700">{student.student_name}</div>
                          <div className="text-xs text-slate-500">Need: {student.required_subject}</div>
                        </button>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            <div className="grid md:grid-cols-12 gap-6">
              <div className="md:col-span-4 lg:col-span-3">
                <Card>
                  <CardHeader className="bg-slate-50">
                    <div className="flex justify-between items-center">
                      <CardTitle className="text-sm">Student List</CardTitle>
                      <span className="text-xs bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full">
                        {students.length}
                      </span>
                    </div>
                  </CardHeader>
                  <CardContent className="p-2 space-y-1 max-h-[600px] overflow-y-auto">
                    {students.map((student) => (
                      <button
                        key={student.student_id}
                        onClick={() => selectStudent(student.student_id)}
                        className={`w-full text-left p-3 rounded-lg text-sm transition-all border ${
                          selectedStudentId === student.student_id
                            ? "bg-indigo-50 border-indigo-200 text-indigo-900"
                            : "border-transparent hover:bg-slate-50"
                        }`}
                      >
                        <div className="font-bold truncate">{student.student_name}</div>
                        <div className="text-xs flex justify-between mt-1 opacity-75">
                          <span>{student.required_subject}</span>
                          {student.student_id.startsWith("MANUAL") && (
                            <span className="bg-indigo-200 text-indigo-800 text-[10px] px-1 rounded">NEW</span>
                          )}
                        </div>
                      </button>
                    ))}
                  </CardContent>
                </Card>
              </div>

              <div className="md:col-span-8 lg:col-span-9">
                {isLoading ? (
                  <div className="h-full flex flex-col items-center justify-center text-indigo-600">
                    <div className="mb-6 relative">
                      <span className="text-6xl animate-spin block">⚙️</span>
                    </div>
                    <p className="text-2xl font-bold animate-pulse">Matching Tutors...</p>
                    <p className="text-sm text-slate-400 mt-2">Scanning proximity & subjects</p>
                  </div>
                ) : currentStudent ? (
                  <div>
                    <h2 className="text-2xl font-bold text-slate-800 mb-2">Results for {currentStudent.student_name}</h2>
                    <p className="text-slate-500 text-sm mb-4">
                      Target: {currentStudent.required_subject} near{" "}
                      <span className="font-mono bg-slate-100 px-1 rounded">
                        {parseFloat(currentStudent.location_lat.toString()).toFixed(3)},{" "}
                        {parseFloat(currentStudent.location_long.toString()).toFixed(3)}
                      </span>
                    </p>

                    {matchedTutors.length === 0 ? (
                      <Card>
                        <CardContent className="p-12 text-center">
                          <span className="text-4xl block mb-2">🤷‍♂️</span>
                          <p className="text-slate-500 font-medium">No matches found.</p>
                          <p className="text-slate-400 text-xs">Try checking the subject name or adding more tutors.</p>
                        </CardContent>
                      </Card>
                    ) : (
                      <div className="grid gap-3">
                        {matchedTutors.map((tutor, idx) => (
                          <Card key={idx} className="hover:shadow-md transition-all">
                            <CardContent className="p-4 flex justify-between items-center">
                              <div className="flex items-center gap-4">
                                <div
                                  className={`w-10 h-10 rounded-full flex items-center justify-center font-bold ${
                                    idx === 0
                                      ? "bg-yellow-100 text-yellow-700 ring-2 ring-yellow-200"
                                      : "bg-slate-100 text-slate-500"
                                  }`}
                                >
                                  {idx + 1}
                                </div>
                                <div>
                                  <h4 className="font-bold text-slate-800">{tutor.tutor_name}</h4>
                                  <div className="text-xs text-slate-500 flex gap-2">
                                    <span className="bg-slate-100 px-1.5 rounded border border-slate-200">
                                      {tutor.subject}
                                    </span>
                                    <span className="flex items-center text-yellow-500">⭐ {tutor.rating}</span>
                                    <span>₹{tutor.hourly_rate}/hr</span>
                                  </div>
                                </div>
                              </div>
                              <div className="text-right">
                                <div
                                  className={`text-lg font-bold ${
                                    tutor.distance! < 20 ? "text-green-600" : "text-slate-600"
                                  }`}
                                >
                                  {tutor.distance} km
                                </div>
                                <div className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">
                                  Distance
                                </div>
                              </div>
                            </CardContent>
                          </Card>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-slate-300">
                    <span className="text-6xl mb-4 opacity-20">👈</span>
                    <p className="text-lg font-medium text-slate-400">Waiting for selection...</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
