
describe('IssueEmailSettingsCard E2E Tests', () => {
  const emailsPath = '/notification/v1/settings/issues/emails';
  const userId = '11111111-1111-1111-1111-111111111111';

  const defaultSettings = {
    userId,
    issueCreated: true,
    issueUpdated: true,
    issueAssigned: true,
    issueMessageCreated: true,
  };

  let settings: typeof defaultSettings;

  beforeEach(() => {
    settings = { ...defaultSettings };

    cy.intercept('GET', '/api/v1/user', {
      statusCode: 200,
      body: {
        id: userId,
        name: 'Test User',
        firstName: 'Test',
        lastName: 'User',
        email: 'test@example.com',
        registerDate: '2024-01-01',
        lastLoginDate: '2024-01-15T10:00:00',
      },
    }).as('getUser');

    cy.intercept('GET', '/api/v1/projects*', {
      statusCode: 200,
      body: {
        first: 0,
        size: 1,
        total: 1,
        projects: [
          {
            id: 'df3d6629-257b-46dc-bbbe-7d3605dd4e03',
            name: 'Musterhaus',
            memberRole: 'MANAGER',
            readOnly: false,
          },
        ],
      },
    }).as('getProjects');

    cy.intercept('GET', '/api/v1/organizations', {
      statusCode: 200,
      body: { organizations: [] },
    }).as('getOrganizations');

    cy.intercept('GET', '/api/v1/organizations/employments', {
      statusCode: 200,
      body: { employees: [] },
    }).as('getOrganizationEmployments');

    cy.intercept('GET', '/ticketing/v1/activities*', {
      statusCode: 200,
      body: {
        size: 0,
        nextCursor: null,
        activities: [],
      },
    }).as('getActivityFeeds');

    cy.intercept('GET', emailsPath, (req) => {
      req.reply({ statusCode: 200, body: settings });
    }).as('getEmailSettings');

    cy.intercept('PATCH', emailsPath, (req) => {
      settings = { ...settings, ...req.body };
      req.reply({ statusCode: 200, body: settings });
    }).as('updateEmailSettings');
  });

  function visitSettings() {
    cy.visit('/manager/account-settings');
    cy.wait('@getUser');
    cy.wait('@getEmailSettings');
  }

  it('renders the three email settings with their stored values', () => {
    settings.issueUpdated = false;

    visitSettings();

    cy.get('#email-setting-issueCreated').should('be.checked');
    cy.get('#email-setting-issueUpdated').should('not.be.checked');
    cy.get('#email-setting-issueAssigned').should('be.checked');
    cy.get('#email-setting-issueMessageCreated').should('not.exist');
  });

  it('updates only the changed flag and preserves it after reloading', () => {
    visitSettings();

    cy.get('#email-setting-issueAssigned').should('be.checked');

    cy.get('label[for="email-setting-issueAssigned"]').click();

    cy.wait('@updateEmailSettings')
      .its('request.body')
      .should('deep.equal', { issueAssigned: false });

    cy.get('#email-setting-issueAssigned').should('not.be.checked');
    cy.get('#email-setting-issueCreated').should('be.checked');
    cy.get('#email-setting-issueUpdated').should('be.checked');

    cy.reload();
    cy.wait('@getEmailSettings');

    cy.get('#email-setting-issueAssigned').should('not.be.checked');
    cy.get('#email-setting-issueCreated').should('be.checked');
    cy.get('#email-setting-issueUpdated').should('be.checked');
  });

  it('rolls back a failed update and allows retrying', () => {
    cy.intercept(
      {
        method: 'PATCH', url: emailsPath, times: 1 
      },
      {
        statusCode: 500,
        body: { message: 'Internal Server Error' },
      },
    ).as('failedUpdate');

    visitSettings();

    cy.get('#email-setting-issueAssigned').should('be.checked');
    cy.get('.p-toast-message-error').should('not.exist');

    cy.get('label[for="email-setting-issueAssigned"]').click();

    cy.wait('@failedUpdate')
      .its('response.statusCode')
      .should('eq', 500);

    cy.get('#email-setting-issueAssigned')
      .should('be.checked')
      .and('not.be.disabled');

    cy.get('.p-toast-message-error')
      .should('have.length', 1)
      .and('be.visible');

    cy.get('label[for="email-setting-issueAssigned"]').click();

    cy.wait('@updateEmailSettings')
      .its('response.statusCode')
      .should('eq', 200);

    cy.get('#email-setting-issueAssigned')
      .should('not.be.checked')
      .and('not.be.disabled');
  });
  
  it('shows a hint without requesting email settings when there is no project', () => {
    cy.intercept('GET', '/api/v1/projects*', {
      statusCode: 200,
      body: {
        first: 0,
        size: 0,
        total: 0,
        projects: [],
      },
    }).as('getEmptyProjects');

    cy.visit('/manager/account-settings');
    cy.wait('@getUser');
    cy.wait('@getEmptyProjects');

    cy.contains('.p-message', 'E-Mail-Einstellungen sind verfügbar').should('be.visible');

    cy.get('#email-setting-issueCreated').should('not.exist');
    cy.get('#email-setting-issueUpdated').should('not.exist');
    cy.get('#email-setting-issueAssigned').should('not.exist');

    cy.get('@getEmailSettings.all').should('have.length', 0);
  });
});
