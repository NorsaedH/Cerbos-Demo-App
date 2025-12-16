// Prevent timers and async operations from running after tests
beforeAll(async () => {
    // Set test environment
    process.env.NODE_ENV = 'test';
    
    // Use fake timers to prevent real timers from running
    jest.useFakeTimers();
});

afterEach(async () => {
    // Clear all timers after each test
    jest.clearAllTimers();
});

afterAll(async () => {
    // Restore real timers
    jest.useRealTimers();
    
    // Force exit to prevent hanging
    jest.clearAllTimers();
});