import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Layout from "@/components/Layout";
import Dashboard from "@/pages/Dashboard";
import Inventory from "@/pages/Inventory";
import Analysis from "@/pages/Analysis";
import Activity from "@/pages/Activity";
import Reports from "@/pages/Reports";
import Adjustment from "@/pages/Adjustment";

export default function App() {
  return (
    <Router>
      <Layout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/inventory" element={<Inventory />} />
          <Route path="/analysis" element={<Analysis />} />
          <Route path="/activity" element={<Activity />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/adjustment" element={<Adjustment />} />
        </Routes>
      </Layout>
    </Router>
  );
}
