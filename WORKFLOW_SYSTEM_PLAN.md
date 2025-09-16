# Enhanced Workflow System with Global Link Resolution

## 1. Unified Output Structure
```
output/
├── workflow-1-name/     # Each workflow gets subfolder
│   ├── pages/
│   ├── images/
│   └── files/
├── workflow-2-name/
│   ├── pages/
│   ├── images/
│   └── files/
└── missing-links.json   # Generated list of unresolved links
```

## 2. Enhanced Workflow Configuration
```json
{
  "globalConfig": {
    "output": { "baseDir": "./output" },
    "linkOverrides": {
      "https://notion.so/missing-page-abc123": {
        "title": "External Reference",
        "path": "external/reference.md"
      }
    }
  },
  "workflows": [
    {
      "name": "knowledge-base",
      "url": "https://notion.so/workspace/kb-abc123",
      "config": { /* workflow-specific overrides */ }
    }
  ]
}
```

## 3. Two-Pass Global Link Processing

**Pass 1 - Registry Building:**
- Extract all pages from ALL workflows
- Build unified global link registry across workflows
- Each page knows its workflow subfolder path

**Pass 2 - Content Generation:**
- Convert all pages with full cross-workflow link context
- Apply link overrides from configuration
- Generate missing-links.json for unresolved references

## 4. New Components

### `WorkflowEngine` Service:
- Orchestrates multi-workflow processing
- Manages global link registry across workflows
- Handles missing link detection and override application

### Enhanced `LinkRegistry`:
- Track workflow context for each page
- Support cross-workflow link resolution
- Generate missing links report

### `LinkOverrideManager`:
- Apply manual link mappings from config
- Handle external references and custom redirects

## 5. Missing Links Management
- Auto-generate `missing-links.json` with unresolved URLs
- Support for manual link overrides in config
- Option to re-run processing after adding overrides

## 6. Implementation Benefits
- **Global Link Resolution**: Links work across all workflows
- **Organized Output**: Clean subfolder structure per workflow
- **Missing Link Recovery**: Manual override system for edge cases
- **Incremental Improvement**: Add overrides and re-process

This approach ensures comprehensive link handling while maintaining organized output structure.