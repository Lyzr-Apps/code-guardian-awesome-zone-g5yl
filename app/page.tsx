'use client'

import React, { useState, useCallback } from 'react'
import { callAIAgent, type AIAgentResponse } from '@/lib/aiAgent'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  VscShield,
  VscCode,
  VscWarning,
  VscError,
  VscInfo,
  VscBug,
  VscLock,
  VscDashboard,
  VscChecklist,
  VscHistory,
  VscPlay,
  VscCheck,
  VscChevronDown,
  VscChevronRight,
  VscFile,
  VscSearch,
  VscClose,
  VscRefresh,
} from 'react-icons/vsc'

// ---- Constants ----
const AGENT_ID = '6999d3cb55533a893b08fabd'

const LANGUAGES = [
  'JavaScript', 'TypeScript', 'Python', 'Go', 'Rust', 'Java', 'C++', 'Ruby', 'PHP', 'Swift', 'Kotlin', 'Other',
] as const

const REVIEW_FOCUSES = [
  'Full Review', 'Security Audit', 'Performance Analysis', 'Bug Detection', 'Style Check',
] as const

// ---- Types ----
interface CodeReviewSummary {
  health_score: number
  total_issues: number
  critical_count: number
  warning_count: number
  info_count: number
  top_priorities: string[]
  positive_observations: string[]
}

interface CodeReviewIssue {
  severity: string
  category: string
  title: string
  description: string
  line_reference: string
  suggestion: string
  code_example: string
}

interface ReviewMetadata {
  files_analyzed: number
  language_detected: string
  review_focus: string
}

interface CodeReviewResponse {
  summary: CodeReviewSummary
  issues: CodeReviewIssue[]
  review_metadata: ReviewMetadata
}

interface HistoryEntry {
  id: string
  timestamp: string
  language: string
  reviewFocus: string
  healthScore: number
  totalIssues: number
  data: CodeReviewResponse
  codeSnippet: string
}

// ---- Sample Data ----
const SAMPLE_CODE = `function processUserData(users) {
  var result = [];
  for (var i = 0; i < users.length; i++) {
    var user = users[i];
    if (user.password == "admin123") {
      console.log("Admin found: " + user.email);
    }
    var query = "SELECT * FROM users WHERE id = " + user.id;
    eval(user.customScript);
    result.push({
      name: user.name,
      email: user.email,
      password: user.password
    });
  }
  return result;
}

async function fetchData(url) {
  try {
    const res = await fetch(url);
    const data = res.json();
    return data;
  } catch(e) {
    // silently ignore errors
  }
}`

const SAMPLE_RESPONSE: CodeReviewResponse = {
  summary: {
    health_score: 28,
    total_issues: 8,
    critical_count: 4,
    warning_count: 3,
    info_count: 1,
    top_priorities: [
      'Remove SQL injection vulnerability in query construction',
      'Eliminate eval() usage - severe security risk',
      'Never expose passwords in response objects or logs',
    ],
    positive_observations: [
      'Good use of async/await pattern in fetchData',
      'Functions have clear, descriptive naming conventions',
      'Data transformation logic is straightforward and readable',
    ],
  },
  issues: [
    {
      severity: 'critical',
      category: 'security',
      title: 'SQL Injection Vulnerability',
      description: 'Constructing SQL queries with string concatenation using user-supplied input creates a critical SQL injection vulnerability.',
      line_reference: 'Line 8',
      suggestion: 'Use parameterized queries or an ORM to safely handle user input in database queries.',
      code_example: 'const query = "SELECT * FROM users WHERE id = ?"; db.query(query, [user.id]);',
    },
    {
      severity: 'critical',
      category: 'security',
      title: 'Dangerous eval() Usage',
      description: 'Using eval() on user-supplied data allows arbitrary code execution, creating a severe remote code execution vulnerability.',
      line_reference: 'Line 9',
      suggestion: 'Remove eval() entirely. If dynamic execution is needed, use a sandboxed environment or a safe expression parser.',
      code_example: '// Remove eval entirely\n// If custom logic needed, use a safe parser:\nimport { evaluate } from "safe-eval-lib";\nevaluate(user.customScript, safeContext);',
    },
    {
      severity: 'critical',
      category: 'security',
      title: 'Password Exposed in Response',
      description: 'User passwords are included in the returned result objects, potentially exposing sensitive credentials to unauthorized parties.',
      line_reference: 'Lines 10-14',
      suggestion: 'Never include password fields in API responses. Strip sensitive fields before returning data.',
      code_example: 'result.push({\n  name: user.name,\n  email: user.email,\n  // NEVER include password\n});',
    },
    {
      severity: 'critical',
      category: 'security',
      title: 'Hardcoded Password Comparison',
      description: 'Comparing against a hardcoded password string is extremely insecure. Passwords should be hashed and compared securely.',
      line_reference: 'Line 5',
      suggestion: 'Use proper authentication with hashed passwords and a role-based access system.',
      code_example: 'const isAdmin = await bcrypt.compare(inputPassword, user.hashedPassword);\nif (user.role === "admin") { ... }',
    },
    {
      severity: 'warning',
      category: 'bug',
      title: 'Missing await on res.json()',
      description: 'fetch response.json() returns a Promise but is not awaited, meaning data will be a Promise object instead of the parsed JSON.',
      line_reference: 'Line 22',
      suggestion: 'Add await keyword before res.json() to properly parse the response.',
      code_example: 'const data = await res.json();',
    },
    {
      severity: 'warning',
      category: 'quality',
      title: 'Silent Error Swallowing',
      description: 'The catch block in fetchData silently ignores all errors, making debugging impossible and hiding potential issues.',
      line_reference: 'Lines 24-25',
      suggestion: 'Log the error and either re-throw or return a meaningful error state.',
      code_example: 'catch (error) {\n  console.error("Failed to fetch data:", error);\n  throw new Error(`Fetch failed: ${error.message}`);\n}',
    },
    {
      severity: 'warning',
      category: 'style',
      title: 'Using var Instead of const/let',
      description: 'The code uses var declarations which have function scope and can lead to hoisting bugs. Modern JavaScript uses const and let.',
      line_reference: 'Lines 2-4',
      suggestion: 'Replace all var declarations with const (for values that do not change) or let (for variables that are reassigned).',
      code_example: 'const result = [];\nfor (let i = 0; i < users.length; i++) {\n  const user = users[i];\n  ...\n}',
    },
    {
      severity: 'info',
      category: 'performance',
      title: 'Use Array Methods Instead of For Loop',
      description: 'The traditional for loop can be replaced with Array.map() for cleaner, more functional code.',
      line_reference: 'Lines 3-15',
      suggestion: 'Use .map() or .filter().map() for data transformation pipelines.',
      code_example: 'const result = users.map(({ name, email }) => ({\n  name,\n  email,\n}));',
    },
  ],
  review_metadata: {
    files_analyzed: 1,
    language_detected: 'JavaScript',
    review_focus: 'Full Review',
  },
}

// ---- Error Boundary ----
class PageErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-950 text-gray-100">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-gray-400 mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-emerald-600 text-white rounded-md text-sm hover:bg-emerald-500 transition-colors"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ---- Helpers ----
function getSeverityColor(severity: string): string {
  switch (severity?.toLowerCase()) {
    case 'critical': return 'text-red-400'
    case 'warning': return 'text-amber-400'
    case 'info': return 'text-blue-400'
    default: return 'text-gray-400'
  }
}

function getSeverityBg(severity: string): string {
  switch (severity?.toLowerCase()) {
    case 'critical': return 'bg-red-500/15 text-red-400 border-red-500/30'
    case 'warning': return 'bg-amber-500/15 text-amber-400 border-amber-500/30'
    case 'info': return 'bg-blue-500/15 text-blue-400 border-blue-500/30'
    default: return 'bg-gray-500/15 text-gray-400 border-gray-500/30'
  }
}

function getCategoryColor(category: string): string {
  switch (category?.toLowerCase()) {
    case 'security': return 'bg-purple-500/15 text-purple-400 border-purple-500/30'
    case 'bug': return 'bg-rose-500/15 text-rose-400 border-rose-500/30'
    case 'performance': return 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30'
    case 'quality': return 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30'
    case 'style': return 'bg-violet-500/15 text-violet-400 border-violet-500/30'
    default: return 'bg-gray-500/15 text-gray-400 border-gray-500/30'
  }
}

function getCategoryIcon(category: string) {
  switch (category?.toLowerCase()) {
    case 'security': return <VscLock className="w-3.5 h-3.5" />
    case 'bug': return <VscBug className="w-3.5 h-3.5" />
    case 'performance': return <VscDashboard className="w-3.5 h-3.5" />
    case 'quality': return <VscChecklist className="w-3.5 h-3.5" />
    case 'style': return <VscChecklist className="w-3.5 h-3.5" />
    default: return <VscInfo className="w-3.5 h-3.5" />
  }
}

function getSeverityIcon(severity: string) {
  switch (severity?.toLowerCase()) {
    case 'critical': return <VscError className="w-4 h-4" />
    case 'warning': return <VscWarning className="w-4 h-4" />
    case 'info': return <VscInfo className="w-4 h-4" />
    default: return <VscInfo className="w-4 h-4" />
  }
}

function getHealthColor(score: number): string {
  if (score <= 40) return '#ef4444'
  if (score <= 70) return '#f59e0b'
  return '#10b981'
}

function getHealthLabel(score: number): string {
  if (score <= 40) return 'Critical'
  if (score <= 70) return 'Needs Improvement'
  return 'Healthy'
}

function parseReviewResponse(result: AIAgentResponse): CodeReviewResponse | null {
  try {
    if (!result?.success || !result?.response?.result) return null

    const rawResult = result.response.result as any

    // Case 1: Already the correct shape
    if (rawResult?.summary && rawResult?.issues) {
      return rawResult as CodeReviewResponse
    }

    // Case 2: String that needs parsing
    if (typeof rawResult === 'string') {
      try {
        const parsed = JSON.parse(rawResult)
        if (parsed?.summary && parsed?.issues) return parsed
      } catch {
        const jsonMatch = rawResult.match(/\{[\s\S]*\}/)
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0])
          if (parsed?.summary && parsed?.issues) return parsed
        }
      }
    }

    // Case 3: Nested inside .response
    if (rawResult?.response) {
      const inner = typeof rawResult.response === 'string'
        ? JSON.parse(rawResult.response)
        : rawResult.response
      if (inner?.summary && inner?.issues) return inner
    }

    // Case 4: Nested inside .result
    if (rawResult?.result) {
      const inner = typeof rawResult.result === 'string'
        ? JSON.parse(rawResult.result)
        : rawResult.result
      if (inner?.summary && inner?.issues) return inner
    }

    // Case 5: text field contains JSON
    if (rawResult?.text && typeof rawResult.text === 'string') {
      const jsonMatch = rawResult.text.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0])
        if (parsed?.summary && parsed?.issues) return parsed
      }
    }

    return null
  } catch {
    return null
  }
}

function formatTimestamp(ts: string): string {
  try {
    const d = new Date(ts)
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  } catch {
    return ts
  }
}

// ---- Subcomponents ----

function HealthScoreRing({ score }: { score: number }) {
  const radius = 54
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (score / 100) * circumference
  const color = getHealthColor(score)

  return (
    <div className="relative flex items-center justify-center">
      <svg width="140" height="140" viewBox="0 0 140 140" className="-rotate-90">
        <circle cx="70" cy="70" r={radius} stroke="currentColor" strokeWidth="10" fill="none" className="text-gray-800" />
        <circle cx="70" cy="70" r={radius} stroke={color} strokeWidth="10" fill="none" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={offset} className="transition-all duration-1000 ease-out" />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-bold text-white">{score}</span>
        <span className="text-xs text-gray-400 mt-0.5">/ 100</span>
      </div>
    </div>
  )
}

function IssueSeverityBreakdown({ summary }: { summary: CodeReviewSummary }) {
  return (
    <div className="flex gap-3 mt-3">
      <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/10 border border-red-500/20">
        <VscError className="w-3.5 h-3.5 text-red-400" />
        <span className="text-xs font-medium text-red-400">{summary?.critical_count ?? 0}</span>
        <span className="text-xs text-red-400/70">Critical</span>
      </div>
      <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20">
        <VscWarning className="w-3.5 h-3.5 text-amber-400" />
        <span className="text-xs font-medium text-amber-400">{summary?.warning_count ?? 0}</span>
        <span className="text-xs text-amber-400/70">Warning</span>
      </div>
      <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-500/10 border border-blue-500/20">
        <VscInfo className="w-3.5 h-3.5 text-blue-400" />
        <span className="text-xs font-medium text-blue-400">{summary?.info_count ?? 0}</span>
        <span className="text-xs text-blue-400/70">Info</span>
      </div>
    </div>
  )
}

function IssueCard({ issue }: { issue: CodeReviewIssue }) {
  const [expanded, setExpanded] = useState(false)

  return (
    <div className="rounded-lg border border-gray-700/50 bg-gray-800/50 overflow-hidden transition-all duration-200 hover:border-gray-600/60">
      <div className="p-4">
        <div className="flex items-start gap-3">
          <div className={`mt-0.5 ${getSeverityColor(issue?.severity)}`}>
            {getSeverityIcon(issue?.severity)}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1.5">
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider border ${getSeverityBg(issue?.severity)}`}>
                {issue?.severity ?? 'unknown'}
              </span>
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider border ${getCategoryColor(issue?.category)}`}>
                {getCategoryIcon(issue?.category)}
                {issue?.category ?? 'unknown'}
              </span>
              {issue?.line_reference && (
                <span className="text-[10px] text-gray-500 font-mono">{issue.line_reference}</span>
              )}
            </div>
            <h4 className="text-sm font-semibold text-gray-100 mb-1">{issue?.title ?? 'Untitled Issue'}</h4>
            <p className="text-xs text-gray-400 leading-relaxed">{issue?.description ?? ''}</p>
            {issue?.suggestion && (
              <div className="mt-2.5 flex items-start gap-2 p-2.5 rounded-md bg-emerald-950/40 border border-emerald-500/15">
                <VscCheck className="w-3.5 h-3.5 text-emerald-400 mt-0.5 flex-shrink-0" />
                <p className="text-xs text-emerald-300/90 leading-relaxed">{issue.suggestion}</p>
              </div>
            )}
          </div>
        </div>
        {issue?.code_example && (
          <div className="mt-3 ml-7">
            <button
              onClick={() => setExpanded(!expanded)}
              className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-300 transition-colors"
            >
              {expanded ? <VscChevronDown className="w-3.5 h-3.5" /> : <VscChevronRight className="w-3.5 h-3.5" />}
              <VscCode className="w-3.5 h-3.5" />
              Code Example
            </button>
            {expanded && (
              <pre className="mt-2 p-3 rounded-md bg-gray-900/80 border border-gray-700/40 overflow-x-auto">
                <code className="text-xs text-gray-300 font-mono whitespace-pre-wrap">{issue.code_example}</code>
              </pre>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function ScanningAnimation() {
  return (
    <div className="flex flex-col items-center justify-center py-16 space-y-6">
      <div className="relative">
        <div className="w-20 h-20 rounded-full border-2 border-emerald-500/30 flex items-center justify-center">
          <VscShield className="w-10 h-10 text-emerald-400 animate-pulse" />
        </div>
        <div className="absolute inset-0 w-20 h-20 rounded-full border-2 border-emerald-500/50 border-t-emerald-400 animate-spin" />
      </div>
      <div className="text-center">
        <p className="text-sm font-medium text-gray-200">Analyzing your code...</p>
        <p className="text-xs text-gray-500 mt-1">CodeSentry is scanning for issues, vulnerabilities, and improvements</p>
      </div>
    </div>
  )
}

// ---- Main Page ----
export default function Page() {
  const [code, setCode] = useState('')
  const [language, setLanguage] = useState('JavaScript')
  const [reviewFocus, setReviewFocus] = useState('Full Review')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reviewData, setReviewData] = useState<CodeReviewResponse | null>(null)
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [showSampleData, setShowSampleData] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [severityFilter, setSeverityFilter] = useState<string>('all')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [selectedHistoryId, setSelectedHistoryId] = useState<string | null>(null)
  const [showHistory, setShowHistory] = useState(false)

  // Computed values
  const effectiveCode = showSampleData && !code ? SAMPLE_CODE : code
  const effectiveLineCount = effectiveCode.split('\n').length
  const effectiveCharCount = effectiveCode.length

  const displayData = showSampleData && !reviewData ? SAMPLE_RESPONSE : reviewData

  // Filter issues
  const filteredIssues = (() => {
    if (!displayData) return []
    const issues = Array.isArray(displayData.issues) ? displayData.issues : []
    return issues
      .filter((issue) => {
        const sevMatch = severityFilter === 'all' || issue?.severity?.toLowerCase() === severityFilter
        const catMatch = categoryFilter === 'all' || issue?.category?.toLowerCase() === categoryFilter
        return sevMatch && catMatch
      })
      .sort((a, b) => {
        const order: Record<string, number> = { critical: 0, warning: 1, info: 2 }
        return (order[a?.severity?.toLowerCase()] ?? 3) - (order[b?.severity?.toLowerCase()] ?? 3)
      })
  })()

  const handleAnalyze = useCallback(async () => {
    const codeToAnalyze = showSampleData && !code ? SAMPLE_CODE : code
    if (!codeToAnalyze.trim()) {
      setError('Please paste some code to analyze.')
      return
    }

    setLoading(true)
    setError(null)
    setReviewData(null)
    setActiveAgentId(AGENT_ID)
    setSeverityFilter('all')
    setCategoryFilter('all')

    try {
      const langToUse = showSampleData && !code ? 'JavaScript' : language
      const focusToUse = showSampleData && !code ? 'Full Review' : reviewFocus
      const message = `Please review the following ${langToUse} code. Focus: ${focusToUse}.\n\n\`\`\`${langToUse.toLowerCase()}\n${codeToAnalyze}\n\`\`\``

      const result = await callAIAgent(message, AGENT_ID)
      const parsed = parseReviewResponse(result)

      if (parsed) {
        setReviewData(parsed)
        const nowStr = new Date().toISOString()
        const entry: HistoryEntry = {
          id: `review-${Date.now()}`,
          timestamp: nowStr,
          language: langToUse,
          reviewFocus: focusToUse,
          healthScore: parsed.summary?.health_score ?? 0,
          totalIssues: parsed.summary?.total_issues ?? 0,
          data: parsed,
          codeSnippet: codeToAnalyze.substring(0, 80) + (codeToAnalyze.length > 80 ? '...' : ''),
        }
        setHistory((prev) => [entry, ...prev].slice(0, 20))
      } else {
        setError('Unable to parse the review response. The agent may have returned an unexpected format. Please try again.')
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'An unexpected error occurred while analyzing the code.')
    } finally {
      setLoading(false)
      setActiveAgentId(null)
    }
  }, [code, language, reviewFocus, showSampleData])

  const handleViewHistoryItem = useCallback((entry: HistoryEntry) => {
    setReviewData(entry.data)
    setSelectedHistoryId(entry.id)
    setSeverityFilter('all')
    setCategoryFilter('all')
  }, [])

  const handleClearResults = useCallback(() => {
    setReviewData(null)
    setError(null)
    setSelectedHistoryId(null)
  }, [])

  return (
    <PageErrorBoundary>
      <div className="min-h-screen bg-gray-950 text-gray-100">
        {/* Header */}
        <header className="sticky top-0 z-40 border-b border-gray-800/60 bg-gray-950/95 backdrop-blur-md">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                <VscShield className="w-6 h-6 text-emerald-400" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-white tracking-tight">CodeSentry</h1>
                <p className="text-[11px] text-gray-500 -mt-0.5">AI-Powered Code Review Agent</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-500">Sample Data</span>
                <Switch checked={showSampleData} onCheckedChange={setShowSampleData} className="data-[state=checked]:bg-emerald-600" />
              </div>
              <button
                onClick={() => setShowHistory(!showHistory)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-md bg-gray-800 border border-gray-700 text-gray-300 hover:bg-gray-700 hover:text-gray-100 transition-colors lg:hidden"
              >
                <VscHistory className="w-3.5 h-3.5" />
                History
                {history.length > 0 && (
                  <span className="ml-1 px-1.5 py-0.5 rounded-full text-[10px] bg-gray-700 text-gray-300">{history.length}</span>
                )}
              </button>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6">
          <div className="flex flex-col lg:flex-row gap-6">
            {/* Left Column: Input + History */}
            <div className="w-full lg:w-[420px] flex-shrink-0 space-y-4">
              {/* Code Input Card */}
              <Card className="bg-gray-900 border-gray-800">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2 text-gray-100">
                    <VscCode className="w-4 h-4 text-emerald-400" />
                    Code Input
                  </CardTitle>
                  <CardDescription className="text-gray-500 text-xs">
                    Paste your code or PR diff below for analysis
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="relative">
                    <textarea
                      value={effectiveCode}
                      onChange={(e) => setCode(e.target.value)}
                      placeholder="Paste your code here for review..."
                      className="w-full h-56 p-3 rounded-lg bg-gray-950 border border-gray-700/60 text-gray-200 text-xs font-mono resize-none focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500/40 placeholder:text-gray-600 transition-colors"
                      spellCheck={false}
                    />
                    <div className="absolute bottom-2 right-2 flex items-center gap-2 text-[10px] text-gray-600">
                      <span>{effectiveLineCount} lines</span>
                      <span className="text-gray-700">|</span>
                      <span>{effectiveCharCount} chars</span>
                    </div>
                  </div>

                  {/* Language and Focus selectors */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-gray-500 uppercase tracking-wider font-medium mb-1 block">Language</label>
                      <Select value={language} onValueChange={setLanguage}>
                        <SelectTrigger className="h-9 bg-gray-950 border-gray-700/60 text-xs text-gray-300">
                          <SelectValue placeholder="Language" />
                        </SelectTrigger>
                        <SelectContent className="bg-gray-900 border-gray-700">
                          {LANGUAGES.map((lang) => (
                            <SelectItem key={lang} value={lang} className="text-xs text-gray-300 focus:bg-gray-800 focus:text-gray-100">
                              {lang}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <label className="text-[10px] text-gray-500 uppercase tracking-wider font-medium mb-1 block">Review Focus</label>
                      <Select value={reviewFocus} onValueChange={setReviewFocus}>
                        <SelectTrigger className="h-9 bg-gray-950 border-gray-700/60 text-xs text-gray-300">
                          <SelectValue placeholder="Focus" />
                        </SelectTrigger>
                        <SelectContent className="bg-gray-900 border-gray-700">
                          {REVIEW_FOCUSES.map((focus) => (
                            <SelectItem key={focus} value={focus} className="text-xs text-gray-300 focus:bg-gray-800 focus:text-gray-100">
                              {focus}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {/* Analyze Button */}
                  <Button
                    onClick={handleAnalyze}
                    disabled={loading || (!effectiveCode.trim())}
                    className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-medium transition-colors disabled:opacity-50"
                  >
                    {loading ? (
                      <span className="flex items-center gap-2">
                        <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        Analyzing...
                      </span>
                    ) : (
                      <span className="flex items-center gap-2">
                        <VscPlay className="w-4 h-4" />
                        Analyze Code
                      </span>
                    )}
                  </Button>

                  {/* Error Display */}
                  {error && (
                    <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 flex items-start gap-2">
                      <VscError className="w-4 h-4 text-red-400 mt-0.5 flex-shrink-0" />
                      <div className="flex-1">
                        <p className="text-xs text-red-300">{error}</p>
                        <button
                          onClick={handleAnalyze}
                          className="mt-2 flex items-center gap-1.5 text-xs text-red-400 hover:text-red-300 transition-colors"
                        >
                          <VscRefresh className="w-3 h-3" />
                          Retry
                        </button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* History Section - Desktop */}
              <Card className="bg-gray-900 border-gray-800 hidden lg:block">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center gap-2 text-gray-200">
                    <VscHistory className="w-4 h-4 text-gray-400" />
                    Review History
                    {history.length > 0 && (
                      <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded-full bg-gray-800 text-gray-400">{history.length}</span>
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {history.length === 0 ? (
                    <p className="text-xs text-gray-600 py-4 text-center">No reviews yet. Analyze some code to get started.</p>
                  ) : (
                    <ScrollArea className="h-[280px]">
                      <div className="space-y-2 pr-2">
                        {history.map((entry) => (
                          <button
                            key={entry.id}
                            onClick={() => handleViewHistoryItem(entry)}
                            className={`w-full text-left p-2.5 rounded-lg border transition-all duration-150 ${selectedHistoryId === entry.id ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-gray-800/50 border-gray-700/40 hover:bg-gray-800 hover:border-gray-700'}`}
                          >
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-xs font-medium text-gray-200">{entry.language}</span>
                              <div className="flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: getHealthColor(entry.healthScore) }} />
                                <span className="text-xs font-mono text-gray-400">{entry.healthScore}</span>
                              </div>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] text-gray-500">{entry.reviewFocus}</span>
                              <span className="text-[10px] text-gray-600">{formatTimestamp(entry.timestamp)}</span>
                            </div>
                            <p className="text-[10px] text-gray-600 font-mono mt-1 truncate">{entry.codeSnippet}</p>
                          </button>
                        ))}
                      </div>
                    </ScrollArea>
                  )}
                </CardContent>
              </Card>

              {/* Agent Status */}
              <Card className="bg-gray-900 border-gray-800">
                <CardContent className="py-3 px-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${activeAgentId ? 'bg-emerald-400 animate-pulse' : 'bg-gray-600'}`} />
                      <span className="text-xs text-gray-400">CodeSentry Agent</span>
                    </div>
                    <span className="text-[10px] text-gray-600 font-mono">{activeAgentId ? 'Analyzing...' : 'Ready'}</span>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Right Column: Results */}
            <div className="flex-1 min-w-0">
              {/* Mobile History Overlay */}
              {showHistory && (
                <div className="lg:hidden mb-4">
                  <Card className="bg-gray-900 border-gray-800">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-sm flex items-center gap-2 text-gray-200">
                          <VscHistory className="w-4 h-4 text-gray-400" />
                          Review History
                        </CardTitle>
                        <button onClick={() => setShowHistory(false)} className="text-gray-500 hover:text-gray-300">
                          <VscClose className="w-4 h-4" />
                        </button>
                      </div>
                    </CardHeader>
                    <CardContent>
                      {history.length === 0 ? (
                        <p className="text-xs text-gray-600 py-4 text-center">No reviews yet.</p>
                      ) : (
                        <div className="space-y-2 max-h-60 overflow-y-auto">
                          {history.map((entry) => (
                            <button
                              key={entry.id}
                              onClick={() => { handleViewHistoryItem(entry); setShowHistory(false) }}
                              className={`w-full text-left p-2.5 rounded-lg border transition-all ${selectedHistoryId === entry.id ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-gray-800/50 border-gray-700/40 hover:bg-gray-800'}`}
                            >
                              <div className="flex items-center justify-between mb-1">
                                <span className="text-xs font-medium text-gray-200">{entry.language}</span>
                                <span className="text-xs font-mono text-gray-400">{entry.healthScore}/100</span>
                              </div>
                              <span className="text-[10px] text-gray-500">{entry.reviewFocus} - {formatTimestamp(entry.timestamp)}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              )}

              {/* Loading State */}
              {loading && <ScanningAnimation />}

              {/* Empty State */}
              {!loading && !displayData && !error && (
                <div className="flex flex-col items-center justify-center py-24 text-center">
                  <div className="p-5 rounded-2xl bg-gray-800/30 border border-gray-800 mb-6">
                    <VscShield className="w-14 h-14 text-gray-700" />
                  </div>
                  <h2 className="text-xl font-semibold text-gray-300 mb-2">Ready to Review Your Code</h2>
                  <p className="text-sm text-gray-500 max-w-md mb-6">
                    Paste your code in the input panel and click Analyze to get a comprehensive code review covering security, bugs, performance, and style.
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-lg">
                    {[
                      { icon: <VscLock className="w-5 h-5" />, label: 'Security', color: 'text-purple-400' },
                      { icon: <VscBug className="w-5 h-5" />, label: 'Bug Detection', color: 'text-rose-400' },
                      { icon: <VscDashboard className="w-5 h-5" />, label: 'Performance', color: 'text-cyan-400' },
                      { icon: <VscChecklist className="w-5 h-5" />, label: 'Code Quality', color: 'text-indigo-400' },
                    ].map((item) => (
                      <div key={item.label} className="flex flex-col items-center gap-1.5 p-3 rounded-lg bg-gray-800/40 border border-gray-800">
                        <span className={item.color}>{item.icon}</span>
                        <span className="text-[10px] text-gray-500 font-medium">{item.label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Results */}
              {!loading && displayData && (
                <div className="space-y-4">
                  {/* Clear results */}
                  {reviewData && (
                    <div className="flex justify-end">
                      <button onClick={handleClearResults} className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-300 transition-colors">
                        <VscClose className="w-3 h-3" />
                        Clear Results
                      </button>
                    </div>
                  )}

                  {/* Health Score + Summary */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {/* Health Score */}
                    <Card className="bg-gray-900 border-gray-800 md:col-span-1">
                      <CardContent className="pt-6 flex flex-col items-center">
                        <HealthScoreRing score={displayData.summary?.health_score ?? 0} />
                        <div className="mt-3 text-center">
                          <span className="text-xs font-bold uppercase tracking-wider" style={{ color: getHealthColor(displayData.summary?.health_score ?? 0) }}>
                            {getHealthLabel(displayData.summary?.health_score ?? 0)}
                          </span>
                          <p className="text-[10px] text-gray-500 mt-0.5">
                            {displayData.summary?.total_issues ?? 0} issue{(displayData.summary?.total_issues ?? 0) !== 1 ? 's' : ''} found
                          </p>
                        </div>
                        <IssueSeverityBreakdown summary={displayData.summary} />
                      </CardContent>
                    </Card>

                    {/* Tabbed Summary */}
                    <Card className="bg-gray-900 border-gray-800 md:col-span-2">
                      <CardContent className="pt-6">
                        <Tabs defaultValue="priorities">
                          <TabsList className="bg-gray-800 mb-3">
                            <TabsTrigger value="priorities" className="text-xs data-[state=active]:bg-gray-700 data-[state=active]:text-white">
                              Top Priorities
                            </TabsTrigger>
                            <TabsTrigger value="positives" className="text-xs data-[state=active]:bg-gray-700 data-[state=active]:text-white">
                              Positive Observations
                            </TabsTrigger>
                            <TabsTrigger value="metadata" className="text-xs data-[state=active]:bg-gray-700 data-[state=active]:text-white">
                              Review Info
                            </TabsTrigger>
                          </TabsList>

                          <TabsContent value="priorities">
                            <div className="space-y-2">
                              {Array.isArray(displayData.summary?.top_priorities) && displayData.summary.top_priorities.length > 0 ? (
                                displayData.summary.top_priorities.map((priority, idx) => (
                                  <div key={idx} className="flex items-start gap-2.5 p-2.5 rounded-lg bg-red-500/5 border border-red-500/10">
                                    <span className="flex-shrink-0 w-5 h-5 rounded-full bg-red-500/20 text-red-400 flex items-center justify-center text-[10px] font-bold mt-0.5">
                                      {idx + 1}
                                    </span>
                                    <p className="text-xs text-gray-300 leading-relaxed">{priority}</p>
                                  </div>
                                ))
                              ) : (
                                <p className="text-xs text-gray-500 py-4 text-center">No priority fixes identified.</p>
                              )}
                            </div>
                          </TabsContent>

                          <TabsContent value="positives">
                            <div className="space-y-2">
                              {Array.isArray(displayData.summary?.positive_observations) && displayData.summary.positive_observations.length > 0 ? (
                                displayData.summary.positive_observations.map((obs, idx) => (
                                  <div key={idx} className="flex items-start gap-2.5 p-2.5 rounded-lg bg-emerald-500/5 border border-emerald-500/10">
                                    <VscCheck className="w-4 h-4 text-emerald-400 mt-0.5 flex-shrink-0" />
                                    <p className="text-xs text-gray-300 leading-relaxed">{obs}</p>
                                  </div>
                                ))
                              ) : (
                                <p className="text-xs text-gray-500 py-4 text-center">No positive observations noted.</p>
                              )}
                            </div>
                          </TabsContent>

                          <TabsContent value="metadata">
                            <div className="space-y-2.5">
                              <div className="flex items-center justify-between p-2.5 rounded-lg bg-gray-800/50 border border-gray-700/40">
                                <div className="flex items-center gap-2">
                                  <VscFile className="w-4 h-4 text-gray-400" />
                                  <span className="text-xs text-gray-400">Files Analyzed</span>
                                </div>
                                <span className="text-xs font-medium text-gray-200">{displayData.review_metadata?.files_analyzed ?? 0}</span>
                              </div>
                              <div className="flex items-center justify-between p-2.5 rounded-lg bg-gray-800/50 border border-gray-700/40">
                                <div className="flex items-center gap-2">
                                  <VscCode className="w-4 h-4 text-gray-400" />
                                  <span className="text-xs text-gray-400">Language Detected</span>
                                </div>
                                <span className="text-xs font-medium text-gray-200">{displayData.review_metadata?.language_detected ?? 'N/A'}</span>
                              </div>
                              <div className="flex items-center justify-between p-2.5 rounded-lg bg-gray-800/50 border border-gray-700/40">
                                <div className="flex items-center gap-2">
                                  <VscSearch className="w-4 h-4 text-gray-400" />
                                  <span className="text-xs text-gray-400">Review Focus</span>
                                </div>
                                <span className="text-xs font-medium text-gray-200">{displayData.review_metadata?.review_focus ?? 'N/A'}</span>
                              </div>
                            </div>
                          </TabsContent>
                        </Tabs>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Issues Section */}
                  <Card className="bg-gray-900 border-gray-800">
                    <CardHeader className="pb-3">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <CardTitle className="text-sm flex items-center gap-2 text-gray-200">
                          <VscWarning className="w-4 h-4 text-amber-400" />
                          Issues Found
                          <span className="text-xs font-normal text-gray-500">
                            ({filteredIssues.length} of {Array.isArray(displayData.issues) ? displayData.issues.length : 0})
                          </span>
                        </CardTitle>
                        <div className="flex items-center gap-2">
                          <Select value={severityFilter} onValueChange={setSeverityFilter}>
                            <SelectTrigger className="h-7 w-[120px] bg-gray-950 border-gray-700/60 text-[11px] text-gray-300">
                              <SelectValue placeholder="Severity" />
                            </SelectTrigger>
                            <SelectContent className="bg-gray-900 border-gray-700">
                              <SelectItem value="all" className="text-xs text-gray-300 focus:bg-gray-800 focus:text-gray-100">All Severity</SelectItem>
                              <SelectItem value="critical" className="text-xs text-red-400 focus:bg-gray-800 focus:text-red-300">Critical</SelectItem>
                              <SelectItem value="warning" className="text-xs text-amber-400 focus:bg-gray-800 focus:text-amber-300">Warning</SelectItem>
                              <SelectItem value="info" className="text-xs text-blue-400 focus:bg-gray-800 focus:text-blue-300">Info</SelectItem>
                            </SelectContent>
                          </Select>
                          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                            <SelectTrigger className="h-7 w-[130px] bg-gray-950 border-gray-700/60 text-[11px] text-gray-300">
                              <SelectValue placeholder="Category" />
                            </SelectTrigger>
                            <SelectContent className="bg-gray-900 border-gray-700">
                              <SelectItem value="all" className="text-xs text-gray-300 focus:bg-gray-800 focus:text-gray-100">All Categories</SelectItem>
                              <SelectItem value="security" className="text-xs text-purple-400 focus:bg-gray-800 focus:text-purple-300">Security</SelectItem>
                              <SelectItem value="bug" className="text-xs text-rose-400 focus:bg-gray-800 focus:text-rose-300">Bug</SelectItem>
                              <SelectItem value="performance" className="text-xs text-cyan-400 focus:bg-gray-800 focus:text-cyan-300">Performance</SelectItem>
                              <SelectItem value="quality" className="text-xs text-indigo-400 focus:bg-gray-800 focus:text-indigo-300">Quality</SelectItem>
                              <SelectItem value="style" className="text-xs text-violet-400 focus:bg-gray-800 focus:text-violet-300">Style</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      {filteredIssues.length === 0 ? (
                        <div className="py-8 text-center">
                          <VscCheck className="w-8 h-8 text-gray-700 mx-auto mb-2" />
                          <p className="text-xs text-gray-500">
                            {(Array.isArray(displayData.issues) ? displayData.issues.length : 0) === 0
                              ? 'No issues found. Great job!'
                              : 'No issues match the current filters.'}
                          </p>
                        </div>
                      ) : (
                        <ScrollArea className="max-h-[600px]">
                          <div className="space-y-3 pr-2">
                            {filteredIssues.map((issue, idx) => (
                              <IssueCard key={idx} issue={issue} />
                            ))}
                          </div>
                        </ScrollArea>
                      )}
                    </CardContent>
                  </Card>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </PageErrorBoundary>
  )
}
