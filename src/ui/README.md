# User Interface Components

Modal dialogs, forms, and UI components for user interaction with the Linear Sync plugin.

## 📄 Files

| File                    | Purpose                          |
| ----------------------- | -------------------------------- |
| `setup-wizard-modal.ts` | Initial plugin setup wizard      |
| `confirm-modal.ts`      | Generic confirmation dialog      |
| `text-input-modal.ts`   | Text input dialog for user input |

## 📁 Subdirectories

| Directory                        | Purpose                |
| -------------------------------- | ---------------------- |
| **[components/](./components/)** | Reusable UI components |

## 🎯 Purpose

The UI layer provides:

- Modal dialogs for user interaction
- Setup and configuration wizards
- Confirmation and input dialogs
- Reusable UI components
- Form validation and error handling

## 🎨 UI Architecture

```mermaid
graph TB
    subgraph "Obsidian UI"
        Modal[Modal Base]
        Setting[Setting API]
    end

    subgraph "Plugin UI"
        SW[Setup Wizard]
        CM[Confirm Modal]
        TI[Text Input]
        FS[Folder Suggest]
    end

    subgraph "User Interaction"
        U[User]
    end

    U --> SW
    U --> CM
    U --> TI
    SW --> Modal
    CM --> Modal
    TI --> Modal
    FS --> Setting
```

## 🧙 Setup Wizard Modal

### Purpose

Guides users through initial plugin configuration:

- API key setup
- Team selection
- Folder configuration
- Sync options

### Implementation

```typescript
export class SetupWizardModal extends Modal {
  private step = 0;
  private config: WizardConfig = {};

  constructor(
    app: App,
    private plugin: LinearSyncPlugin,
  ) {
    super(app);
  }

  onOpen() {
    this.displayCurrentStep();
  }

  private displayCurrentStep() {
    switch (this.step) {
      case 0:
        this.showWelcome();
        break;
      case 1:
        this.showApiKeySetup();
        break;
      case 2:
        this.showTeamSelection();
        break;
      case 3:
        this.showFolderSetup();
        break;
      case 4:
        this.showComplete();
        break;
    }
  }
}
```

### Wizard Flow

```mermaid
sequenceDiagram
    participant User
    participant Wizard
    participant Plugin
    participant Linear

    User->>Wizard: Open setup
    Wizard->>User: Show welcome
    User->>Wizard: Enter API key
    Wizard->>Linear: Validate key
    Linear-->>Wizard: Teams list
    Wizard->>User: Select teams
    User->>Wizard: Configure folders
    Wizard->>Plugin: Save settings
    Wizard->>User: Setup complete
```

## ✅ Confirmation Modal

### Purpose

Generic confirmation dialog for destructive actions:

- Delete confirmations
- Reset confirmations
- Warning dialogs

### Usage

```typescript
const modal = new ConfirmModal(
  this.app,
  "Delete Issue?",
  "This will permanently delete the issue. This action cannot be undone.",
  "Delete",
  "Cancel",
);

modal.onConfirm = () => {
  // Perform delete action
};

modal.open();
```

### Configuration

```typescript
interface ConfirmModalOptions {
  title: string;
  message: string;
  confirmText?: string; // Default: "Confirm"
  cancelText?: string; // Default: "Cancel"
  warning?: boolean; // Show warning styling
}
```

## 📝 Text Input Modal

### Purpose

Collect text input from users:

- Rename operations
- Custom values
- Search queries

### Implementation

```typescript
export class TextInputModal extends Modal {
  private result: string = "";
  onSubmit?: (result: string) => void;

  constructor(
    app: App,
    private title: string,
    private placeholder: string = "",
    private initialValue: string = "",
  ) {
    super(app);
  }

  onOpen() {
    const { contentEl } = this;

    contentEl.createEl("h2", { text: this.title });

    const inputEl = contentEl.createEl("input", {
      type: "text",
      placeholder: this.placeholder,
      value: this.initialValue,
    });

    inputEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        this.submit();
      }
    });
  }
}
```

### Validation

```typescript
interface InputValidation {
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  pattern?: RegExp;
  custom?: (value: string) => string | null;
}

// Example usage
const validation: InputValidation = {
  required: true,
  pattern: /^[A-Z]{2,4}-\d+$/,
  custom: (value) => {
    if (forbiddenWords.includes(value)) {
      return "This value is not allowed";
    }
    return null;
  },
};
```

## 🎨 UI Components

### Common Patterns

#### Setting Builder

```typescript
function createSetting(
  containerEl: HTMLElement,
  name: string,
  desc: string,
): Setting {
  return new Setting(containerEl).setName(name).setDesc(desc);
}
```

#### Error Display

```typescript
function showError(containerEl: HTMLElement, error: string) {
  const errorEl = containerEl.createDiv("error-message");
  errorEl.setText(error);
  errorEl.addClass("mod-warning");

  setTimeout(() => errorEl.remove(), 5000);
}
```

#### Loading State

```typescript
function showLoading(containerEl: HTMLElement) {
  const loadingEl = containerEl.createDiv("loading-container");
  loadingEl.createEl("div", { cls: "loading-spinner" });
  loadingEl.createEl("span", { text: "Loading..." });

  return () => loadingEl.remove();
}
```

## 🎨 Styling

### CSS Classes

```css
/* Modal styling */
.linear-sync-modal {
  min-width: 500px;
}

.linear-sync-modal .error-message {
  color: var(--text-error);
  margin: 10px 0;
}

.linear-sync-modal .success-message {
  color: var(--text-success);
  margin: 10px 0;
}

.linear-sync-modal .loading-spinner {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
```

## 🧪 Testing UI Components

### Modal Testing

```typescript
describe("SetupWizardModal", () => {
  it("should progress through steps", () => {
    const modal = new SetupWizardModal(mockApp, mockPlugin);
    modal.open();

    expect(modal.step).toBe(0);

    modal.nextStep();
    expect(modal.step).toBe(1);

    modal.previousStep();
    expect(modal.step).toBe(0);
  });
});
```

### Event Testing

```typescript
it("should handle form submission", () => {
  const onSubmit = jest.fn();
  const modal = new TextInputModal(mockApp, "Test");
  modal.onSubmit = onSubmit;

  modal.open();
  const input = modal.contentEl.querySelector("input");
  input.value = "test value";

  const event = new KeyboardEvent("keydown", { key: "Enter" });
  input.dispatchEvent(event);

  expect(onSubmit).toHaveBeenCalledWith("test value");
});
```

## 🚀 Best Practices

### Accessibility

- Use semantic HTML elements
- Provide keyboard navigation
- Include ARIA labels
- Support screen readers

### User Experience

- Show loading states
- Provide clear error messages
- Validate input before submission
- Offer helpful placeholder text

### Performance

- Lazy load heavy components
- Clean up event listeners
- Dispose of resources in `onClose()`

## 🔮 Future Enhancements

- [ ] Keyboard shortcuts
- [ ] Drag and drop support
- [ ] Progress indicators
- [ ] Toast notifications
- [ ] Context menus
- [ ] Tooltips
- [ ] Multi-step forms
- [ ] Advanced validation

## 📚 Related Documentation

- [UI Components](./components/README.md)
- [Settings UI](../settings/README.md)
- [Obsidian Modal API](https://docs.obsidian.md/Reference/TypeScript+API/Modal)
- [Main Plugin](../main.ts)

