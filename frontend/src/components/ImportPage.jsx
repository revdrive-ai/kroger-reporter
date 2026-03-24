import { useState, useEffect, useCallback } from 'react'
import { Upload, CheckCircle, AlertTriangle, FileText } from 'lucide-react'

export default function ImportPage() {
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [history, setHistory] = useState([])

  const loadHistory = () => {
    fetch('/api/import-history')
      .then(r => r.json())
      .then(setHistory)
      .catch(() => {})
  }

  useEffect(() => { loadHistory() }, [])

  const handleFile = useCallback(async (file) => {
    if (!file) return
    setUploading(true)
    setResult(null)
    setError(null)

    const formData = new FormData()
    formData.append('file', file)

    try {
      const res = await fetch('/api/import', { method: 'POST', body: formData })
      const data = await res.json()
      if (res.ok) {
        setResult(data)
        loadHistory()
      } else {
        setError(data.error || 'Import failed')
      }
    } catch (e) {
      setError('Failed to connect to server')
    } finally {
      setUploading(false)
    }
  }, [])

  const onDrop = (e) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    handleFile(file)
  }

  const onFileSelect = (e) => {
    handleFile(e.target.files[0])
  }

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold text-taupe-900">Import CSV Data</h2>

      {/* Drop zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`border-2 border-dashed rounded-lg p-12 text-center transition-colors ${
          dragging ? 'border-brand-500 bg-brand-50' : 'border-gray-300 bg-white'
        }`}
      >
        <Upload className="mx-auto mb-4 text-taupe-400" size={40} />
        <p className="text-taupe-600 mb-2">
          {uploading ? 'Importing...' : 'Drag & drop your Kroger CSV here'}
        </p>
        <p className="text-sm text-taupe-400 mb-4">or</p>
        <label className="inline-block px-4 py-2 bg-brand-700 text-white rounded cursor-pointer hover:bg-brand-800 transition-colors text-sm font-medium">
          Choose File
          <input type="file" accept=".csv" onChange={onFileSelect} className="hidden" />
        </label>
      </div>

      {/* Result */}
      {result && (
        <div className={`rounded-lg p-4 flex items-start gap-3 ${
          result.weeks_added > 0 ? 'bg-green-50 border border-green-200' : 'bg-yellow-50 border border-yellow-200'
        }`}>
          {result.weeks_added > 0 ? (
            <CheckCircle className="text-green-600 mt-0.5 flex-shrink-0" size={20} />
          ) : (
            <AlertTriangle className="text-yellow-600 mt-0.5 flex-shrink-0" size={20} />
          )}
          <div>
            <p className={`font-medium ${result.weeks_added > 0 ? 'text-green-800' : 'text-yellow-800'}`}>
              {result.message}
            </p>
            {result.total_rows > 0 && (
              <p className="text-sm text-gray-600 mt-1">
                {result.total_rows.toLocaleString()} total rows inserted
              </p>
            )}
          </div>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-800">
          {error}
        </div>
      )}

      {/* Import History */}
      {history.length > 0 && (
        <div>
          <h3 className="text-lg font-medium text-taupe-900 mb-3 flex items-center gap-2">
            <FileText size={18} />
            Import History
          </h3>
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-2.5 font-medium text-taupe-600">Date</th>
                  <th className="text-left px-4 py-2.5 font-medium text-taupe-600">Filename</th>
                  <th className="text-right px-4 py-2.5 font-medium text-taupe-600">Weeks Added</th>
                  <th className="text-right px-4 py-2.5 font-medium text-taupe-600">Weeks Skipped</th>
                  <th className="text-right px-4 py-2.5 font-medium text-taupe-600">Rows</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.id} className="border-b border-gray-100 last:border-0 hover:bg-gray-50">
                    <td className="px-4 py-2.5 text-taupe-700">{new Date(h.import_date).toLocaleString()}</td>
                    <td className="px-4 py-2.5 text-taupe-700 font-mono text-xs">{h.filename}</td>
                    <td className="px-4 py-2.5 text-right text-taupe-700">{h.weeks_added}</td>
                    <td className="px-4 py-2.5 text-right text-taupe-700">{h.weeks_skipped}</td>
                    <td className="px-4 py-2.5 text-right text-taupe-700">{h.total_rows?.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
