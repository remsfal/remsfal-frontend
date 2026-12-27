describe('TenantIssueDetails E2E Tests', () => {
  const baseIssue = {
    id: 'issue-1',
    title: 'Heizung defekt',
    status: 'OPEN',
    type: 'DEFECT',
    agreementId: 'agreement-1',
    category: 'GENERAL',
    location: 'Küche',
    description: 'Wasser tropft von der Decke',
    modifiedAt: '2026-01-02T00:00:00.000Z',
  };

  function setupCommonIntercepts() {
    cy.intercept('GET', '/api/v1/user', {
      statusCode: 200,
      body: {
        id: 'user-tenant-123',
        firstName: 'Max',
        lastName: 'Mustermann',
        email: 'max@example.com',
        registerDate: '2024-01-01',
        lastLoginDate: '2024-01-15T10:00:00',
      },
    }).as('getUser');

    cy.intercept('GET', '/api/v1/projects?offset=0&limit=10', {
      statusCode: 200,
      body: {
        first: 0,
        size: 0,
        total: 0,
        projects: [],
      },
    }).as('getProjects');

    cy.intercept('GET', '/api/v1/tenancies', {
      statusCode: 200,
      body: { agreements: [] },
    }).as('getTenancies');

    cy.intercept('GET', '/ticketing/v1/tenant-relations/issues*', {
      statusCode: 200,
      body: { size: 1, issues: [baseIssue] },
    }).as('getIssueList');

    // TenantIssueTimelineCard loads the timeline for the viewed issue on mount.
    cy.intercept('GET', '/ticketing/v1/tenant-relations/issues/*/timeline', {
      statusCode: 200,
      body: { timelines: [] },
    }).as('getTimeline');

    // TenantIssueRequestsCard loads the manager's requests for the viewed issue on mount.
    cy.intercept('GET', '/ticketing/v1/tenant-relations/issues/*/requests', {
      statusCode: 200,
      body: { requests: [] },
    }).as('getRequests');
  }

  function setupIssueDetail(issue = baseIssue) {
    cy.intercept('GET', `/ticketing/v1/tenant-relations/issues/${issue.id}`, {
      statusCode: 200,
      body: issue,
    }).as('getIssueDetail');
  }

  beforeEach(() => {
    setupCommonIntercepts();
  });


  it('shows progress before communication on a narrow viewport and keeps messages, events and files separate', () => {
    cy.viewport('iphone-x');
    setupIssueDetail();
    cy.intercept('GET', '/ticketing/v1/tenant-relations/issues/*/timeline', {
      statusCode: 200,
      body: {
        timelines: [
          {
            timelineId: 'chat-1', purpose: 'MESSAGE_SENT', message: 'CLOSED'
          },
          {
            timelineId: 'event-1', purpose: 'STATUS_CHANGED', message: 'IN_PROGRESS'
          },
          {
            timelineId: 'event-2',
            purpose: 'ISSUE_CREATED',
            message: baseIssue.description,
            attachments: [{
              attachmentId: 'file-1', fileName: 'Schaden.pdf', downloadUrl: '/schaden.pdf'
            }],
          },
        ],
      },
    });
    cy.visit(`/tenant/issues/${baseIssue.id}`);
    cy.wait('@getIssueDetail');
    cy.get('[aria-current="step"]').should('be.visible').and('contain.text', 'In Prüfung');
    cy.get('[data-testid="timeline-message-input"]').should('not.exist');

    cy.contains('[role="tab"]', 'Nachrichten').click();
    cy.get('[data-testid="timeline-message-input"]').should('be.visible');
    cy.get('[data-testid="tenant-issue-timeline-entry"]').should('have.length', 1).and('contain.text', 'CLOSED');
    cy.get('[aria-current="step"]').should('contain.text', 'In Prüfung');

    cy.contains('[role="tab"]', 'Verlauf').click();
    cy.contains('Status geändert').should('be.visible');
    cy.contains('[role="tab"]', 'Dokumente').click();
    cy.contains('a', 'Schaden.pdf').should('be.visible').and('have.attr', 'href', '/schaden.pdf');
  });

  it('closes the tenant view while keeping its history available', () => {
    setupIssueDetail();
    cy.intercept('POST', '/ticketing/v1/tenant-relations/issues/*/timeline', {
      statusCode: 201,
      body: {},
    }).as('closeNotification');
    cy.visit(`/tenant/issues/${baseIssue.id}`);
    cy.wait('@getIssueDetail');
    cy.contains('button', 'Meldung schließen').click();
    cy.get('[role="dialog"]').contains('button', 'Meldung schließen').click();
    cy.wait('@closeNotification');
    cy.contains('Vom Mieter geschlossen').should('be.visible');
    cy.contains('[role="tab"]', 'Verlauf').click();
    cy.contains('[role="tab"]', 'Nachrichten').click();
    cy.get('[data-testid="timeline-message-input"]').should('not.exist');
    cy.contains('Nachrichtenvorlagen').should('not.exist');
  });

  it('keeps repair feedback available on a closed damage report', () => {
    const closedIssue = {
      ...baseIssue, id: 'issue-closed', status: 'CLOSED'
    };
    setupIssueDetail(closedIssue);
    cy.visit('/tenant/issues/issue-closed');
    cy.wait('@getIssueDetail');
    cy.get('[aria-current="step"]').should('contain.text', 'Schadensmeldung abgeschlossen');
    cy.contains('[role="tab"]', 'Nachrichten').click();
    cy.get('#tenant-message-template').click();
    cy.contains('[role="option"]', 'Nachbesserung anfragen').should('be.visible');
    cy.contains('button', 'Meldung schließen').should('not.exist');
  });
});
