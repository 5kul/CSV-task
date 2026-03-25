import React, { useState, useCallback, useMemo } from 'react';
import Papa from 'papaparse';
import './App.css';
import { Search } from 'lucide-react';

function App() {
  const [data, setData] = useState([]);
  const [filteredData, setFilteredData] = useState([]);
  const [filterValues, setFilterValues] = useState({});
  const [columns, setColumns] = useState([]);
  const [columnTypes, setColumnTypes] = useState({});
  const [searchTerm, setSearchTerm] = useState('');
  const [openFilter, setOpenFilter] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [fileName, setFileName] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(50);


  // Detect column types
  const detectColumnTypes = (parsedData) => {
    const types = {};
    if (parsedData.length === 0) return types;
    
    const sampleSize = Math.min(parsedData.length, 200);
    const columns = Object.keys(parsedData[0]);
    
    columns.forEach(col => {
      const values = parsedData.slice(0, sampleSize).map(row => row[col]).filter(v => v && v.trim());
      if (values.length === 0) {
        types[col] = 'text';
        return;
      }
      
      const uniqueValues = new Set(values);
      if (uniqueValues.size <= 50) {
        types[col] = 'categorical';
      } 
      else if (values.every(v => !isNaN(parseFloat(v)) && isFinite(v))) {
        types[col] = 'numeric';
      }
      else if (values.every(v => !isNaN(Date.parse(v)))) {
        types[col] = 'date';
      } 
      else {
        types[col] = 'text';
      }
    });
    
    return types;
  };

  // Get unique values for categorical columns
  const getUniqueValuesWithCounts = useCallback((column) => {
    if (!data.length) return [];
    const valueMap = new Map();
    data.forEach(row => {
      const val = row[column];
      if (val && val.trim()) {
        valueMap.set(val, (valueMap.get(val) || 0) + 1);
      }
    });
    return Array.from(valueMap.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([value, count]) => ({ value, count }));
  }, [data]);

  // Handle file upload
  const handleFileUpload = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    setIsLoading(true);
    setFileName(file.name);

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (result) => {
        const parsedData = result.data;
        if (parsedData.length > 0) {
          const firstRowKeys = Object.keys(parsedData[0]);
          setColumns(firstRowKeys);
          
          const types = detectColumnTypes(parsedData);
          setColumnTypes(types);
          
          const initialFilters = {};
          firstRowKeys.forEach(col => initialFilters[col] = '');
          setFilterValues(initialFilters);

          setData(parsedData);
          setFilteredData(parsedData);
        }
        setIsLoading(false);
      },
      error: (error) => {
        console.error("Error parsing CSV:", error);
        alert("Failed to parse CSV file. Please check the format.");
        setIsLoading(false);
      }
    });
  };

  // Apply filters
  const applyFilters = useCallback((filters, search) => {
    let filtered = [...data];
    
    filtered = filtered.filter(row => {
      return Object.keys(filters).every(col => {
        const filterValue = filters[col]?.toLowerCase() || '';
        if (filterValue === '') return true;
        
        const cellValue = row[col]?.toString().toLowerCase() || '';
        return cellValue.includes(filterValue);
      });
    });
    
    if (search.trim()) {
      const searchLower = search.toLowerCase();
      filtered = filtered.filter(row => {
        return Object.values(row).some(value => 
          value?.toString().toLowerCase().includes(searchLower)
        );
      });
    }
    
    setFilteredData(filtered);
  }, [data]);

  // Handle filter change
  const handleFilterChange = (column, value) => {
    const newFilterValues = { ...filterValues, [column]: value };
    setFilterValues(newFilterValues);
    applyFilters(newFilterValues, searchTerm);
  };

  // Handle global search
  const handleGlobalSearch = (term) => {
    setSearchTerm(term);
    applyFilters(filterValues, term);
  };

  // Clear all filters
  const clearFilters = () => {
    const emptyFilters = {};
    columns.forEach(col => emptyFilters[col] = '');
    setFilterValues(emptyFilters);
    setSearchTerm('');
    applyFilters(emptyFilters, '');
  };

  // Clear single filter
  const clearSingleFilter = (column) => {
    const newFilterValues = { ...filterValues, [column]: '' };
    setFilterValues(newFilterValues);
    applyFilters(newFilterValues, searchTerm);
  };

  // Get filter display value
  const getFilterDisplayValue = (column) => {
    const value = filterValues[column];
    if (!value) return '';
    if (value.length > 25) return value.substring(0, 25) + '...';
    return value;
  };

  // Active filters count
  const activeFilterCount = Object.values(filterValues).filter(v => v !== '').length;

  // Render filter dropdown content
  const renderFilterDropdown = (column) => {
    const type = columnTypes[column] || 'text';
    const uniqueValues = type === 'categorical' ? getUniqueValuesWithCounts(column) : [];
    const filterValueLower = (filterValues[column] || '').toLowerCase();
    const filteredSuggestions = uniqueValues.filter(({ value }) =>
      value.toLowerCase().includes(filterValueLower)
    );

    return (
      <div className="filter-dropdown-content">
        <input
          type="text"
          placeholder={`Filter ${column}...`}
          value={filterValues[column] || ''}
          onChange={(e) => handleFilterChange(column, e.target.value)}
          onClick={(e) => e.stopPropagation()}
          className="filter-text-input"
          autoFocus
        />
        {type === 'categorical' && filteredSuggestions.length > 0 && (
          <div className="filter-suggestions">
            <div className="suggestions-title">Suggestions:</div>
            <div className="filter-options-list">
              <div 
                className={`filter-option ${!filterValues[column] ? 'active' : ''}`}
                onClick={() => handleFilterChange(column, '')}
              >
                <span className="option-label">All</span>
                <span className="option-count">{data.length}</span>
              </div>
              {filteredSuggestions.map(({ value, count }) => (
                <div 
                  key={value}
                  className={`filter-option ${filterValues[column] === value ? 'active' : ''}`}
                  onClick={() => handleFilterChange(column, value)}
                >
                  <span className="option-label">{value}</span>
                  <span className="option-count">{count}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="dashboard">
      {/* Header */}
      <div className="dashboard-header">
        <div className="header-left">
          <h1>Dashboard</h1>
          <p className="header-subtitle">CSV Data Management</p>
        </div>
        <div className="header-right">
          <div className="upload-btn-wrapper">
            <button className="upload-btn">
              📁 Upload CSV
            </button>
            <input
              type="file"
              accept=".csv"
              onChange={handleFileUpload}
              id="csv-upload"
            />
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="dashboard-content">
        {/* Sidebar - Filters */}
        <div className="sidebar">
          <div className="sidebar-header">
            <h3>Filters</h3>
            {activeFilterCount > 0 && (
              <button onClick={clearFilters} className="clear-all-filters">
                Clear all
              </button>
            )}
          </div>

          {data.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">📊</div>
              <p>No data loaded</p>
              <p className="empty-subtitle">Upload a CSV file to get started</p>
            </div>
          ) : (
            <div className="filters-list">
              {columns.map(column => {
                const hasActiveFilter = filterValues[column] !== '';
                return (
                  <div key={column} className="filter-group">
                    <div 
                      className={`filter-label ${hasActiveFilter ? 'active' : ''}`}
                      onClick={() => setOpenFilter(openFilter === column ? null : column)}
                    >
                      <span className="filter-name">
                        {column}
                        {hasActiveFilter && (
                          <span className="filter-badge-dot">●</span>
                        )}
                      </span>
                      <span className="filter-arrow">
                        {openFilter === column ? '▲' : '▼'}
                      </span>
                    </div>
                    
                    {hasActiveFilter && !openFilter && (
                      <div className="active-filter-value">
                        <span>{getFilterDisplayValue(column)}</span>
                        <button 
                          className="remove-filter"
                          onClick={(e) => {
                            e.stopPropagation();
                            clearSingleFilter(column);
                          }}
                        >
                          ×
                        </button>
                      </div>
                    )}
                    
                    {openFilter === column && (
                      <div className="filter-dropdown">
                        {renderFilterDropdown(column)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Main Content Area */}
        <div className="main-content">
          {/* Search Bar */}
          <div className="search-section">
            <div className="search-container">
            <Search className="search-icon" size={18} />
              <input
                type="text"
                placeholder="Search customers by name or phone..."
                value={searchTerm}
                onChange={(e) => handleGlobalSearch(e.target.value)}
                className="search-input"
                disabled={data.length === 0}
              />
              {searchTerm && (
                <button 
                  className="clear-search-btn"
                  onClick={() => handleGlobalSearch('')}
                >
                  ×
                </button>
              )}
            </div>
          </div>

          {/* Data Table */}
          <div className="data-section">
            {isLoading ? (
              <div className="loading-state">
                <div className="loading-spinner"></div>
                <p>Loading Customers</p>
                <p className="loading-subtitle">Please wait while we fetch the data...</p>
              </div>
            ) : data.length === 0 ? (
              <div className="empty-data-state">
                <div className="empty-icon-large">📄</div>
                <h3>No data loaded</h3>
                <p>Upload a CSV file to view the data</p>
              </div>
            ) : (
              <>
                <div className="table-header-info">
                  <div className="results-count">
                    Showing {Math.min(currentPage * rowsPerPage, filteredData.length)} of {filteredData.length} records (Page {currentPage})
                  </div>
                  {activeFilterCount > 0 && (
                    <div className="active-filters-info">
                      {activeFilterCount} active filter{activeFilterCount !== 1 ? 's' : ''}
                    </div>
                  )}
                </div>
                
                <div className="table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        {columns.map(col => (
                          <th key={col}>
                            <div className="th-content">
                              <span>{col}</span>
                              <span className="column-type-icon">
                                {columnTypes[col] === 'categorical' ? '📊' : 
                                 columnTypes[col] === 'numeric' ? '#️⃣' : 
                                 columnTypes[col] === 'date' ? '📅' : '📝'}
                              </span>
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {filteredData.length === 0 ? (
                        <tr>
                          <td colSpan={columns.length} className="no-results">
                            <div className="no-results-content">
                              <span className="no-results-icon">🔍</span>
                              <p>No matching records found</p>
                              <button onClick={clearFilters} className="clear-filters-btn">
                                Clear all filters
                              </button>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        (() => {
                          const startIdx = (currentPage - 1) * rowsPerPage;
                          const endIdx = startIdx + rowsPerPage;
                          const paginatedData = filteredData.slice(startIdx, endIdx);
                          return paginatedData.map((row, idx) => (
                            <tr key={startIdx + idx}>
                              {columns.map(col => (
                                <td key={col} title={row[col]}>
                                  {row[col]}
                                </td>
                              ))}
                            </tr>
                          ));
                        })()
                      )}
                    </tbody>
                  </table>
                  {filteredData.length > rowsPerPage && (
                    <div className="pagination-container">
                      <button 
                        className="pagination-btn prev"
                        onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                        disabled={currentPage === 1}
                      >
                        ◀ Previous
                      </button>
                      <div className="page-numbers">
                        {[1, 2, 3, Math.ceil(filteredData.length / rowsPerPage)].filter((v, i, a) => a.indexOf(v) === i).map(page => (
                          <button
                            key={page}
                            className={`page-btn ${currentPage === page ? 'active' : ''}`}
                            onClick={() => setCurrentPage(page)}
                          >
                            {page}
                          </button>
                        ))}
                      </div>
                      <button 
                        className="pagination-btn next"
                        onClick={() => setCurrentPage(Math.min(Math.ceil(filteredData.length / rowsPerPage), currentPage + 1))}
                        disabled={currentPage === Math.ceil(filteredData.length / rowsPerPage)}
                      >
                        Next ▶
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;