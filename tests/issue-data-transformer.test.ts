/**
 * Tests for Issue Data Transformer
 */

import { IssueDataTransformer } from '../src/domain/sync/issue-data-transformer';
import type { Issue } from '../src/types/linear';
import type { SyncFieldConfig, StateConfig } from '../src/config/settings';

describe('IssueDataTransformer', () => {
  let transformer: IssueDataTransformer;

  beforeEach(() => {
    transformer = new IssueDataTransformer();
  });

  describe('buildMetadata', () => {
    it('should build basic metadata with all core fields', async () => {
      const mockIssue = createMockIssue({
        id: 'issue-123',
        identifier: 'ENG-123',
        title: 'Test Issue',
        createdAt: '2024-03-15T10:00:00Z',
        updatedAt: '2024-03-16T12:00:00Z',
        team: Promise.resolve({
          id: 'team-456',
          name: 'Engineering',
        }),
      });

      const syncFields: SyncFieldConfig = {
        priority: false,
        estimate: false,
        dueDate: false,
      };

      const metadata = await transformer.buildMetadata(
        mockIssue,
        syncFields,
        'team-456',
        'Engineering',
      );

      expect(metadata.linear_id).toBe('issue-123');
      expect(metadata.linear_identifier).toBe('ENG-123');
      expect(metadata.linear_team_id).toBe('team-456');
      expect(metadata.linear_team_name).toBe('Engineering');
      expect(metadata.auto_sync).toBe(true);
      expect(metadata.created_at).toBe('2024-03-15');
      expect(metadata.updated_at).toBe('2024-03-16');
    });

    it('should include priority when syncFields.priority is true', async () => {
      const mockIssue = createMockIssue({ priority: 2 });

      const syncFields: SyncFieldConfig = {
        priority: true,
        estimate: false,
        dueDate: false,
      };

      const metadata = await transformer.buildMetadata(
        mockIssue,
        syncFields,
        'team-1',
        'Team',
      );

      expect(metadata.priority).toBe(2);
    });

    it('should exclude priority when syncFields.priority is false', async () => {
      const mockIssue = createMockIssue({ priority: 2 });

      const syncFields: SyncFieldConfig = {
        priority: false,
        estimate: false,
        dueDate: false,
      };

      const metadata = await transformer.buildMetadata(
        mockIssue,
        syncFields,
        'team-1',
        'Team',
      );

      expect(metadata.priority).toBeUndefined();
    });

    it('should include estimate when syncFields.estimate is true', async () => {
      const mockIssue = createMockIssue({ estimate: 5 });

      const syncFields: SyncFieldConfig = {
        priority: false,
        estimate: true,
        dueDate: false,
      };

      const metadata = await transformer.buildMetadata(
        mockIssue,
        syncFields,
        'team-1',
        'Team',
      );

      expect(metadata.estimate).toBe(5);
    });

    it('should include due_date when syncFields.dueDate is true and dueDate exists', async () => {
      const mockIssue = createMockIssue({ dueDate: '2024-12-31' });

      const syncFields: SyncFieldConfig = {
        priority: false,
        estimate: false,
        dueDate: true,
      };

      const metadata = await transformer.buildMetadata(
        mockIssue,
        syncFields,
        'team-1',
        'Team',
      );

      expect(metadata.due_date).toBe('2024-12-31');
    });

    it('should handle null/undefined date fields', async () => {
      const mockIssue = createMockIssue({
        startedAt: null,
        completedAt: undefined,
      });

      const syncFields: SyncFieldConfig = {
        priority: false,
        estimate: false,
        dueDate: false,
      };

      const metadata = await transformer.buildMetadata(
        mockIssue,
        syncFields,
        'team-1',
        'Team',
      );

      expect(metadata.started_at).toBe('');
      expect(metadata.completed_at).toBe('');
    });

    it('should include assignee fields when assignee exists', async () => {
      const mockIssue = createMockIssue({});
      mockIssue.assignee = Promise.resolve({
        id: 'user-1',
        name: 'John Doe',
        email: 'john@example.com',
      });

      const syncFields: SyncFieldConfig = {
        priority: false,
        estimate: false,
        dueDate: false,
      };

      const metadata = await transformer.buildMetadata(
        mockIssue,
        syncFields,
        'team-1',
        'Team',
      );

      expect(metadata.assignee).toBe('John Doe');
      expect(metadata.assignee_email).toBe('john@example.com');
    });

    it('should handle relations (blocks and blocked_by)', async () => {
      const mockIssue = createMockIssue({});
      mockIssue.relations = jest.fn().mockResolvedValue({
        nodes: [
          {
            type: 'blocks',
            relatedIssue: Promise.resolve({ identifier: 'ENG-100' }),
          },
          {
            type: 'blocks',
            relatedIssue: Promise.resolve({ identifier: 'ENG-101' }),
          },
          {
            type: 'blocked',
            relatedIssue: Promise.resolve({ identifier: 'ENG-200' }),
          },
        ],
      });

      const syncFields: SyncFieldConfig = {
        priority: false,
        estimate: false,
        dueDate: false,
      };

      const metadata = await transformer.buildMetadata(
        mockIssue,
        syncFields,
        'team-1',
        'Team',
      );

      expect(metadata.blocks).toBe('ENG-100, ENG-101');
      expect(metadata.blocked_by).toBe('ENG-200');
    });
  });

  describe('prepareIssueData', () => {
    it('should prepare complete issue data for templates', async () => {
      const mockIssue = createMockIssue({
        id: 'issue-456',
        identifier: 'PROD-456',
        title: 'Product Feature',
        description: 'A new feature',
        url: 'https://linear.app/issue/456',
        priority: 1,
      });

      const stateConfig: StateConfig = {
        stateId: 'state-1',
        stateName: 'In Progress',
        directoryPath: 'In Progress',
        kanbanColumn: 'In Progress',
        statePosition: 1,
        templateFiles: [],
      };

      const data = await transformer.prepareIssueData(
        mockIssue,
        stateConfig,
        '/vault/issues/PROD-456',
        'Product Team',
        'PROD',
      );

      expect(data.id).toBe('issue-456');
      expect(data.identifier).toBe('PROD-456');
      expect(data.title).toBe('Product Feature');
      expect(data.description).toBe('A new feature');
      expect(data.url).toBe('https://linear.app/issue/456');
      expect(data.phase).toBe('In Progress');
      expect(data.team_name).toBe('Product Team');
      expect(data.team_key).toBe('PROD');
      expect(data.directory).toBe('/vault/issues/PROD-456');
    });

    it('should always include priority fields (not conditional)', async () => {
      const mockIssue = createMockIssue({ priority: 3 });

      const stateConfig: StateConfig = {
        stateId: 'state-1',
        stateName: 'Todo',
        directoryPath: 'Todo',
        kanbanColumn: 'Todo',
        statePosition: 0,
        templateFiles: [],
      };

      const data = await transformer.prepareIssueData(
        mockIssue,
        stateConfig,
        '/vault/issues/ENG-1',
        'Engineering',
        'ENG',
      );

      expect(data.priority).toBe(3);
      expect(data.priority_name).toBe('Medium');
    });

    it('should always include estimate fields', async () => {
      const mockIssue = createMockIssue({ estimate: 8 });

      const stateConfig: StateConfig = {
        stateId: 'state-1',
        stateName: 'Todo',
        directoryPath: 'Todo',
        kanbanColumn: 'Todo',
        statePosition: 0,
        templateFiles: [],
      };

      const data = await transformer.prepareIssueData(
        mockIssue,
        stateConfig,
        '/vault/issues/ENG-1',
        'Engineering',
        'ENG',
      );

      expect(data.estimate).toBe(8);
    });

    it('should handle state with color', async () => {
      const mockIssue = createMockIssue({});
      mockIssue.state = Promise.resolve({
        id: 'state-1',
        name: 'In Review',
        type: 'started',
        color: '#FF5733',
      });

      const stateConfig: StateConfig = {
        stateId: 'state-1',
        stateName: 'In Review',
        directoryPath: 'In Review',
        kanbanColumn: 'In Review',
        statePosition: 2,
        templateFiles: [],
      };

      const data = await transformer.prepareIssueData(
        mockIssue,
        stateConfig,
        '/vault/issues/ENG-1',
        'Engineering',
        'ENG',
      );

      expect(data.state).toBe('In Review');
      expect(data.state_type).toBe('started');
      expect(data.state_color).toBe('#FF5733');
    });

    it('should default assignee to "Unassigned" when null', async () => {
      const mockIssue = createMockIssue({});

      const stateConfig: StateConfig = {
        stateId: 'state-1',
        stateName: 'Todo',
        directoryPath: 'Todo',
        kanbanColumn: 'Todo',
        statePosition: 0,
        templateFiles: [],
      };

      const data = await transformer.prepareIssueData(
        mockIssue,
        stateConfig,
        '/vault/issues/ENG-1',
        'Engineering',
        'ENG',
      );

      expect(data.assignee).toBe('Unassigned');
      expect(data.assignee_email).toBe('');
    });

    it('should include organization data from team', async () => {
      const mockIssue = createMockIssue({});
      mockIssue.team = Promise.resolve({
        id: 'team-1',
        name: 'Engineering',
        organization: Promise.resolve({
          id: 'org-1',
          name: 'Acme Corp',
        }),
      });

      const stateConfig: StateConfig = {
        stateId: 'state-1',
        stateName: 'Todo',
        directoryPath: 'Todo',
        kanbanColumn: 'Todo',
        statePosition: 0,
        templateFiles: [],
      };

      const data = await transformer.prepareIssueData(
        mockIssue,
        stateConfig,
        '/vault/issues/ENG-1',
        'Engineering',
        'ENG',
      );

      expect(data.workspace_name).toBe('Acme Corp');
      expect(data.workspace_id).toBe('org-1');
    });
  });
});

/**
 * Create mock Linear Issue for testing
 */
function createMockIssue(overrides: Partial<Issue> = {}): Issue {
  const defaultIssue: Issue = {
    id: 'test-issue-id',
    identifier: 'ENG-1',
    title: 'Test Issue',
    description: 'Test description',
    url: 'https://linear.app/test',
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-02T00:00:00Z',
    priority: 0,
    estimate: 0,
    customerTicketCount: 0,
    branchName: '',
    // Promise-based fields (Linear SDK pattern)
    state: Promise.resolve({
      id: 'state-1',
      name: 'Todo',
      type: 'unstarted',
      color: '#000000',
    }),
    assignee: Promise.resolve(null),
    creator: Promise.resolve({
      id: 'creator-1',
      name: 'Creator',
      email: 'creator@example.com',
    }),
    project: Promise.resolve(null),
    cycle: Promise.resolve(null),
    parent: Promise.resolve(null),
    team: Promise.resolve({
      id: 'team-1',
      name: 'Engineering',
    }),
    labels: jest.fn().mockResolvedValue({ nodes: [] }),
    comments: jest.fn().mockResolvedValue({ nodes: [] }),
    attachments: jest.fn().mockResolvedValue({ nodes: [] }),
    children: jest.fn().mockResolvedValue({ nodes: [] }),
    relations: jest.fn().mockResolvedValue({ nodes: [] }),
    ...overrides,
  };

  return defaultIssue;
}
