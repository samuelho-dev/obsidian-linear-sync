# Obsidian Community Plugin Submission Guide

## ✅ Pre-Submission Checklist Complete

All critical fixes have been applied:
- ✅ versions.json fixed (0.15.0 → 1.4.0)
- ✅ main.js properly gitignored (not tracked)
- ✅ data.json properly gitignored (sensitive data protected)
- ✅ ROADMAP.md reference removed from README
- ✅ Documentation simplified and updated
- ✅ Manifest.json description concise and clear

## 📋 Current Repository Status

**Commits:**
- `61e9861` - Prepare plugin for Obsidian Community Plugin submission
- `c4b1abd` - Initial release: Obsidian Linear Sync Plugin v1.0.0

**Build Status:**
- TypeScript: ✅ PASSING
- Build output: main.js (1.9MB)
- Platform: browser
- isDesktopOnly: false

## 🚀 Next Steps (Manual Actions Required)

### Step 1: Create GitHub Repository

1. Go to https://github.com/new
2. Create a public repository:
   - **Name:** `obsidian-linear-sync`
   - **Description:** "Bidirectional sync between Linear issues and Obsidian with automatic file generation, multi-team support, and state-based organization."
   - **Public:** ✅ Required for Obsidian community plugins
   - **License:** MIT (already included in repo)

### Step 2: Push Code to GitHub

```bash
# Add remote (replace YOUR_USERNAME with your GitHub username)
git remote add origin https://github.com/YOUR_USERNAME/obsidian-linear-sync.git

# Verify remote
git remote -v

# Push code
git push -u origin main
```

### Step 3: Create GitHub Release

```bash
# Build the plugin
pnpm build

# Create and push tag (NO 'v' prefix!)
git tag 1.0.0
git push origin 1.0.0
```

Then on GitHub:
1. Go to your repository → Releases → "Draft a new release"
2. **Choose tag:** `1.0.0` (just created)
3. **Release title:** `1.0.0`
4. **Description:** Use the template below
5. **Upload files as assets:**
   - `main.js` (from project root)
   - `manifest.json`
   - `styles.css`
6. Click **"Publish release"**

**Release Notes Template:**
```markdown
# Obsidian Linear Sync v1.0.0

Initial release of the Linear Sync plugin for Obsidian.

## Features
- 🔄 Bidirectional sync between Linear issues and Obsidian
- 👥 Multi-team support with independent configurations
- 📝 Progressive template-based file generation
- 📁 State-based directory organization
- 📊 Automatic kanban board generation
- 📡 Webhook integration via Local REST API plugin
- 🔀 Configurable conflict resolution strategies
- 📱 Mobile platform support

## Requirements
- Obsidian v1.4.0 or higher
- Templater plugin (required for template processing)
- Linear API key

## Installation
Install from Obsidian Community Plugins (once approved) or follow README for manual installation.

## Documentation
- [README.md](https://github.com/YOUR_USERNAME/obsidian-linear-sync/blob/main/README.md) - Complete setup guide
- [API.md](https://github.com/YOUR_USERNAME/obsidian-linear-sync/blob/main/API.md) - Technical reference
- [docs/TEMPLATER-GUIDE.md](https://github.com/YOUR_USERNAME/obsidian-linear-sync/blob/main/docs/TEMPLATER-GUIDE.md) - Template configuration

## Support
Report issues at https://github.com/YOUR_USERNAME/obsidian-linear-sync/issues
```

### Step 4: Submit to Obsidian Community Plugins

#### 4.1 Fork obsidian-releases Repository
```bash
# Fork via GitHub UI: https://github.com/obsidianmd/obsidian-releases
# Then clone your fork
git clone https://github.com/YOUR_USERNAME/obsidian-releases.git
cd obsidian-releases
git checkout -b add-linear-sync-plugin
```

#### 4.2 Edit community-plugins.json
Add this entry **at the end** of the array:
```json
{
  "id": "obsidian-linear-sync",
  "name": "Linear Sync",
  "author": "Samuel Ho",
  "description": "Bidirectional sync between Linear issues and Obsidian with automatic file generation, multi-team support, and state-based organization.",
  "repo": "YOUR_USERNAME/obsidian-linear-sync"
}
```

#### 4.3 Commit and Push
```bash
git add community-plugins.json
git commit -m "Add Linear Sync plugin"
git push origin add-linear-sync-plugin
```

#### 4.4 Create Pull Request
1. Go to your fork on GitHub
2. Click "Contribute" → "Open pull request"
3. **Important:** Select "Plugin submission" template
4. Fill out the complete checklist:

**PR Title:**
```
Add plugin: Linear Sync
```

**PR Description:**
```markdown
## Plugin Information
- **Name:** Linear Sync
- **ID:** obsidian-linear-sync
- **Author:** Samuel Ho
- **Repository:** https://github.com/YOUR_USERNAME/obsidian-linear-sync
- **Latest Release:** 1.0.0

## Description
Bidirectional sync between Linear issues and Obsidian with automatic file generation, multi-team support, and state-based organization.

## Key Features
- Bidirectional sync (Linear ↔ Obsidian)
- Multi-team support with independent configurations
- Progressive template system
- Webhook integration (optional)
- Automatic kanban board generation
- Configurable conflict resolution

## Testing
Tested on macOS. Plugin includes platform-aware file watching for mobile support.

## Dependencies
- **Required:** Templater plugin (for template processing)
- **Optional:** Local REST API plugin (for webhook support)

## Note on Bundle Size
The plugin bundles the Linear SDK (1.9MB main.js) to provide full GraphQL API integration. This ensures reliable sync, proper type safety, and future Linear API compatibility.

## Checklist
- [x] GitHub release matches exact version (1.0.0, no 'v' prefix)
- [x] Plugin ID matches in manifest.json and community-plugins.json
- [x] Tested on macOS
- [x] Developer policies reviewed
- [x] Plugin guidelines reviewed
- [x] manifest.json and README.md present
- [x] LICENSE file present (MIT)
- [x] main.js not in source control (only in releases)
```

### Step 5: Wait for Review

**Expected Timeline:**
- Initial triage: 1-3 days (automated checks)
- First review: 3-7 days (maintainer review)
- Total time: 1-3 weeks average

**What Reviewers Check:**
1. Valid JSON syntax ✅
2. Plugin ID uniqueness ✅
3. GitHub release exists (you'll create this)
4. Required files present ✅
5. Code quality and security
6. Performance (bundle size justification ready)
7. Documentation quality ✅
8. License compliance ✅

**Likely Review Questions:**

**Q: Why is the bundle 1.9MB?**
A: The Linear SDK provides official GraphQL integration with proper types and error handling. While large, it ensures reliable sync and future Linear API compatibility. Alternative lightweight GraphQL clients would require maintaining custom Linear API types and query definitions.

**Q: Is Templater dependency clearly documented?**
A: Yes, documented in README prerequisites, badge, and installation section. Plugin will show clear error message if Templater is not installed.

**Q: Have you tested mobile support?**
A: File watching includes platform-aware debouncing for mobile. Full iOS/Android testing recommended but desktop is primary target.

**Q: How do you handle API keys?**
A: API keys stored securely in Obsidian's data.json (per-vault). Clear security warnings in README. Keys never logged or transmitted outside Linear API.

### Step 6: After Approval

1. ✅ Your PR gets merged
2. ✅ Plugin appears in Community Plugins within 24 hours
3. ✅ Monitor GitHub issues for user feedback
4. ✅ Prepare for v1.0.1+ bug fixes and feature updates

## 🎯 Success Criteria Met

Your plugin is **ready for submission** after completing Steps 1-4:

✅ Clean architecture and code quality
✅ Comprehensive documentation
✅ Proper MIT licensing
✅ Clear use case and value proposition
✅ Professional README and setup guide
✅ All sensitive data properly protected
✅ No compiled files in source control
✅ Consistent version requirements

## 📞 Need Help?

- **Obsidian Developer Policies:** https://docs.obsidian.md/Developer+policies
- **Plugin Guidelines:** https://docs.obsidian.md/Plugins/Releasing/Plugin+guidelines
- **Plugin Template:** https://github.com/obsidianmd/obsidian-sample-plugin
- **Developer Discord:** https://obsidian.md/community

---

**Last Updated:** 2025-01-10
**Plugin Version:** 1.0.0
**Status:** Ready for GitHub setup and submission
