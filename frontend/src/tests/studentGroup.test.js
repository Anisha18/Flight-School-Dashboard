// Import necessary testing libraries and React
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import axios from 'axios';
import StudentGroup from './studentGroup';

// Mock axios for API calls
jest.mock('axios');
const mockedAxios = axios;

// Mock React Router navigation
const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
}));

// Mock child components to isolate StudentGroup component testing
// Mock StudentGroupListTable component
jest.mock('../components/studentGroupListTable', () => {
  return function MockStudentGroupListTable({ students, loading, error }) {
    if (loading) return <div>Loading students...</div>;
    if (error) return <div>Error: {error}</div>;
    return (
      <div data-testid="student-list">
        {students.map(student => (
          <div key={student.id}>{student.name}</div>
        ))}
      </div>
    );
  };
});

// Mock AddGroup component for group creation modal
jest.mock('../components/addGroup', () => {
  return function MockAddGroup({ visible, onClose, onSaved }) {
    if (!visible) return null;
    return (
      <div data-testid="add-group-modal">
        <button onClick={onSaved}>Save Group</button>
        <button onClick={onClose}>Close</button>
      </div>
    );
  };
});

// Mock Toast component for notifications
jest.mock('../components/toast', () => {
  return function MockToast({ message, type, onClose }) {
    if (!message) return null;
    return (
      <div data-testid="toast" className={type}>
        {message}
        <button onClick={onClose}>Close Toast</button>
      </div>
    );
  };
});

// Mock AddStudentToGroup component for adding students to groups
jest.mock('../components/addStudentToGroup', () => {
  return function MockAddStudentToGroup({ visible, onClose, onAdded }) {
    if (!visible) return null;
    return (
      <div data-testid="add-student-modal">
        <button onClick={() => onAdded({ firstName: 'New', lastName: 'Student', _id: '123' })}>
          Add Student
        </button>
        <button onClick={onClose}>Close</button>
      </div>
    );
  };
});

// Mock SuccessMessage component for success notifications
jest.mock('../components/successMessage', () => {
  return function MockSuccessMessage({ show, message, onClose }) {
    if (!show) return null;
    return (
      <div data-testid="success-message">
        {message}
        <button onClick={onClose}>Close Success</button>
      </div>
    );
  };
});

// Mock data for testing
const mockStudents = [
  { _id: '1', firstName: 'John', lastName: 'Doe' },
  { _id: '2', firstName: 'Jane', lastName: 'Smith' }
];

const mockGroups = [
  { _id: 'group1', name: 'Group A' },
  { _id: 'group2', name: 'Group B' }
];

// Test suite for StudentGroup component
describe('StudentGroup', () => {
  // Setup before each test
  beforeEach(() => {
    // Clear all mocks to ensure clean state
    jest.clearAllMocks();
    
    // Setup default API responses for different endpoints
    mockedAxios.get.mockImplementation((url) => {
      if (url.includes('/api/students')) {
        return Promise.resolve({ data: { students: mockStudents } });
      }
      if (url.includes('/api/groups') && !url.includes('unassigned')) {
        return Promise.resolve({ data: mockGroups });
      }
      if (url.includes('/api/groups/unassigned-users')) {
        return Promise.resolve({ data: [] });
      }
      if (url.includes('/api/users-with-groups')) {
        return Promise.resolve({ data: mockStudents });
      }
      return Promise.resolve({ data: [] });
    });
  });

  // Test: Component renders with all essential elements
  test('renders StudentGroup component', async () => {
    render(<StudentGroup />);
    
    // Verify main heading and UI elements are present
    expect(screen.getByText('Student Group')).toBeInTheDocument();
    expect(screen.getByText('Group List')).toBeInTheDocument();
    expect(screen.getByText('Create New Group')).toBeInTheDocument();
  });

  // Test: Initial data loading on component mount
  test('loads initial data on mount', async () => {
    render(<StudentGroup />);

    // Wait for API calls to be made during component initialization
    await waitFor(() => {
      expect(mockedAxios.get).toHaveBeenCalledWith(
        expect.stringContaining('/api/students'),
        expect.any(Object)
      );
      expect(mockedAxios.get).toHaveBeenCalledWith(
        expect.stringContaining('/api/groups'),
        expect.any(Object)
      );
    });
  });

  // Test: Navigation functionality
  test('navigates back when back button is clicked', () => {
    render(<StudentGroup />);
    
    // Find and click the back button
    const backButton = screen.getByRole('button', { name: /arrow_back/i });
    fireEvent.click(backButton);
    
    // Verify navigation was called with correct route
    expect(mockNavigate).toHaveBeenCalledWith('/students');
  });

  // Test: Create group modal functionality
  test('opens create group modal when button is clicked', async () => {
    render(<StudentGroup />);
    
    await waitFor(() => {
      // Click the create new group button
      const createButton = screen.getByText('Create New Group');
      fireEvent.click(createButton);
      // Verify modal appears
      expect(screen.getByTestId('add-group-modal')).toBeInTheDocument();
    });
  });

  // Test: All Students group box display
  test('displays All Students group box', async () => {
    render(<StudentGroup />);
    
    await waitFor(() => {
      // Verify All Students option is visible
      expect(screen.getByText('All Students')).toBeInTheDocument();
    });
  });

  // Test: Unassigned students group box display
  test('displays Unassigned group box', async () => {
    render(<StudentGroup />);
    
    await waitFor(() => {
      // Verify Unassigned option is visible
      expect(screen.getByText('Unassigned')).toBeInTheDocument();
    });
  });

  // Test: Display of existing groups from API
  test('displays group boxes for existing groups', async () => {
    render(<StudentGroup />);
    
    await waitFor(() => {
      // Verify mock groups are displayed
      expect(screen.getByText('Group A')).toBeInTheDocument();
      expect(screen.getByText('Group B')).toBeInTheDocument();
    });
  });

  // Test: Group selection and student loading
  test('handles group click and loads group students', async () => {
    render(<StudentGroup />);
    
    await waitFor(() => {
      // Click on a specific group
      const groupBox = screen.getByText('Group A');
      fireEvent.click(groupBox);
    });

    await waitFor(() => {
      // Verify API call is made to fetch students for the selected group
      expect(mockedAxios.get).toHaveBeenCalledWith(
        expect.stringContaining('/api/users-with-groups'),
        expect.objectContaining({
          params: { groupId: 'group1' }
        })
      );
    });
  });

  // Test: All Students functionality
  test('handles All Students click', async () => {
    render(<StudentGroup />);
    
    await waitFor(() => {
      // Click on All Students option
      const allStudentsBox = screen.getByText('All Students');
      fireEvent.click(allStudentsBox);
    });

    await waitFor(() => {
      // Verify API call is made to fetch all students
      expect(mockedAxios.get).toHaveBeenCalledWith(
        expect.stringContaining('/api/students'),
        expect.any(Object)
      );
    });
  });

  // Test: Unassigned students functionality
  test('handles Unassigned students click', async () => {
    render(<StudentGroup />);
    
    await waitFor(() => {
      // Click on Unassigned option
      const unassignedBox = screen.getByText('Unassigned');
      fireEvent.click(unassignedBox);
    });

    await waitFor(() => {
      // Verify API call is made to fetch unassigned students
      expect(mockedAxios.get).toHaveBeenCalledWith(
        expect.stringContaining('/api/groups/unassigned-users'),
        expect.any(Object)
      );
    });
  });

  // Test: Error handling for API failures
  test('handles API error gracefully', async () => {
    // Mock API to return error
    mockedAxios.get.mockRejectedValue(new Error('API Error'));
    
    render(<StudentGroup />);
    
    await waitFor(() => {
      // Verify loading state is shown when API fails
      expect(screen.getByText('Loading students...')).toBeInTheDocument();
    });
  });

  test('shows edit and delete buttons for groups', async () => {
    render(<StudentGroup />);
    
    await waitFor(() => {
      const editButtons = screen.getAllByTitle('Edit Group');
      const deleteButtons = screen.getAllByTitle('Delete Group');
      
      expect(editButtons).toHaveLength(2);
      expect(deleteButtons).toHaveLength(2);
    });
  });

  test('enters edit mode when edit button is clicked', async () => {
    render(<StudentGroup />);
    
    await waitFor(() => {
      const editButtons = screen.getAllByTitle('Edit Group');
      fireEvent.click(editButtons[0]);
      
      expect(screen.getByDisplayValue('Group A')).toBeInTheDocument();
      expect(screen.getByTitle('Save Group Name')).toBeInTheDocument();
      expect(screen.getByTitle('Cancel Edit')).toBeInTheDocument();
    });
  });

  test('saves group name when save button is clicked', async () => {
    mockedAxios.put.mockResolvedValue({});
    
    render(<StudentGroup />);
    
    await waitFor(() => {
      const editButtons = screen.getAllByTitle('Edit Group');
      fireEvent.click(editButtons[0]);
    });

    const input = screen.getByDisplayValue('Group A');
    fireEvent.change(input, { target: { value: 'Updated Group A' } });

    const saveButton = screen.getByTitle('Save Group Name');
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(mockedAxios.put).toHaveBeenCalledWith(
        expect.stringContaining('/api/groups/group1'),
        { name: 'Updated Group A' }
      );
    });
  });

  test('opens delete confirmation when delete button is clicked', async () => {
    render(<StudentGroup />);
    
    await waitFor(() => {
      const deleteButtons = screen.getAllByTitle('Delete Group');
      fireEvent.click(deleteButtons[0]);
      
      expect(screen.getByText('Delete "Group A" group?')).toBeInTheDocument();
      expect(screen.getByText('Yes, delete')).toBeInTheDocument();
      expect(screen.getByText('No')).toBeInTheDocument();
    });
  });

  test('deletes group when confirmed', async () => {
    mockedAxios.delete.mockResolvedValue({});
    
    render(<StudentGroup />);
    
    await waitFor(() => {
      const deleteButtons = screen.getAllByTitle('Delete Group');
      fireEvent.click(deleteButtons[0]);
    });

    const confirmButton = screen.getByText('Yes, delete');
    fireEvent.click(confirmButton);

    await waitFor(() => {
      expect(mockedAxios.delete).toHaveBeenCalledWith(
        expect.stringContaining('/api/groups/group1'),
        expect.any(Object)
      );
    });
  });

  test('scrolls group list left and right', async () => {
    // Mock scrollBy method
    const mockScrollBy = jest.fn();
    Object.defineProperty(HTMLElement.prototype, 'scrollBy', {
      value: mockScrollBy,
      writable: true
    });
    
    render(<StudentGroup />);
    
    await waitFor(() => {
      const leftButton = screen.getByTitle('Scroll Left');
      const rightButton = screen.getByTitle('Scroll Right');
      
      expect(leftButton).toBeInTheDocument();
      expect(rightButton).toBeInTheDocument();
      
      fireEvent.click(leftButton);
      fireEvent.click(rightButton);
      
      expect(mockScrollBy).toHaveBeenCalledTimes(2);
    });
  });

  test('shows no groups message when no groups exist', async () => {
    mockedAxios.get.mockImplementation((url) => {
      if (url.includes('/api/groups') && !url.includes('unassigned')) {
        return Promise.resolve({ data: [] });
      }
      return Promise.resolve({ data: [] });
    });
    
    render(<StudentGroup />);
    
    await waitFor(() => {
      expect(screen.getByText('No groups found')).toBeInTheDocument();
    });
  });

  test('handles group name validation', async () => {
    render(<StudentGroup />);
    
    await waitFor(() => {
      const editButtons = screen.getAllByTitle('Edit Group');
      fireEvent.click(editButtons[0]);
    });

    const input = screen.getByDisplayValue('Group A');
    fireEvent.change(input, { target: { value: '' } });

    const saveButton = screen.getByTitle('Save Group Name');
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(screen.getByTestId('toast')).toBeInTheDocument();
      expect(screen.getByText('Group name cannot be empty.')).toBeInTheDocument();
    });
  });
});