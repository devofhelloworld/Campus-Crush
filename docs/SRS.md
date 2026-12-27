# Software Requirements Specification: Campus Crush (v1.0)

| Field | Value |
|---|---|
| Status | Draft |
| Author | Sujay |
| Date | 28 December 2026 |
| Product name | Campus Crush |

## 1. Introduction

### 1.1 Purpose
This document defines the requirements for the first release of Campus Crush, a web platform for verified college students.

### 1.2 Scope
Campus Crush lets verified students make friends, chat anonymously and control what each friend sees. The first launch is at NIT Patna; the data model supports more campuses later. It is being built as a portfolio project, with no existing users.

**In scope:** verified sign-up, profiles, friend requests, per-friend sharing, anonymous chat, secret crush, friend chat, safety and administration.

**Out of scope for v1:** image or file sharing, voice and video calls, and native mobile apps.

### 1.3 Definitions
| Term | Meaning |
|---|---|
| Student | A verified user aged 18 or over |
| Anonymous chat | A text chat between two verified users who cannot see each other's identity |
| Crush | A private choice of another user, revealed only if mutual |
| Admin | A person who moderates content and users |

## 2. Overall Description

### 2.1 User roles
| Role | Can do |
|---|---|
| Visitor | View the landing page, terms and privacy policy, and sign up |
| Student | Use all student features |
| Admin | Review reports, suspend users, approve campus domains |

### 2.2 Operating environment
A responsive web application for current versions of Chrome, Firefox, Edge and Safari, on mobile and desktop.

### 2.3 Assumptions and constraints
- Every student has a working college email address.
- A college email proves control of an inbox, not age or identity.
- The institute's name and logo are not used without permission.
- The system must be maintainable by one developer or a small team.

## 3. Functional Requirements

Priority: **M** = must have for launch, **S** = should have.

### 3.1 Authentication and accounts
| ID | Requirement | Priority |
|---|---|---|
| AUTH-1 | Sign-up is allowed only with an email from an approved campus domain | M |
| AUTH-2 | The system verifies the email with a one-time code that expires in 10 minutes | M |
| AUTH-3 | Campus is assigned from the email domain and cannot be edited by the user | M |
| AUTH-4 | Users under 18 cannot register; the age check method must be reviewed before public launch | M |
| AUTH-5 | Users accept the terms and privacy notice, and give consent, before an account is created | M |
| AUTH-6 | Users can log in, log out and reset access through their college email | M |
| AUTH-7 | Users can delete their account and personal data | M |

### 3.2 Profiles
| ID | Requirement | Priority |
|---|---|---|
| PRO-1 | A profile holds name, photo, branch, year, interests, bio, phone and social links | M |
| PRO-2 | Only name is required; everything else is optional and hidden by default | M |
| PRO-3 | Students can opt out of appearing in search | M |

### 3.3 Friends and per-friend sharing
| ID | Requirement | Priority |
|---|---|---|
| FRD-1 | Students can send, accept, decline, cancel and remove friendships | M |
| SHR-1 | A user can choose which fields each friend sees, independently of what that friend shares | M |
| SHR-2 | Presets (Acquaintance, Friend, Close friend) can be applied and then adjusted | S |
| SHR-3 | A new friend gets the most restrictive preset | M |
| SHR-4 | A user can preview their profile as any friend sees it | S |
| SHR-5 | Changes and removals take effect immediately and are enforced on the server | M |

### 3.4 Anonymous chat
| ID | Requirement | Priority |
|---|---|---|
| ANO-1 | Chat is opt-in, and users choose whom they want to chat with (women, men or anyone) | M |
| ANO-2 | Users are matched only when both preferences fit | M |
| ANO-3 | Neither user receives the other's identity or profile data | M |
| ANO-4 | The system links each chat to accounts for moderation and tells users so | M |
| ANO-5 | Chat is text only, with filtering of abusive words and phone numbers | M |
| ANO-6 | Either user can leave, block or report in one tap; blocked users are never rematched | M |
| ANO-7 | Identities are revealed only if both agree | S |
| ANO-8 | Messages and match requests are rate limited | M |
| ANO-9 | Chat logs are deleted after a stated period unless legally required or under review | M |

### 3.5 Secret crush
| ID | Requirement | Priority |
|---|---|---|
| CRU-1 | A user can keep up to 5 crushes, visible only to that user | M |
| CRU-2 | Both users are notified only when the choice is mutual | M |
| CRU-3 | Simultaneous choices create exactly one match | M |
| CRU-4 | Changes to the list are limited to prevent guessing who chose whom | M |

### 3.6 Friend chat and notifications
| ID | Requirement | Priority |
|---|---|---|
| MSG-1 | Friends can exchange text messages in real time, in order, with reconnection | M |
| NOT-1 | Users are notified of friend requests, messages and mutual crushes | M |
| NOT-2 | Users can turn off email notifications, except security messages | S |

### 3.7 Safety and administration
| ID | Requirement | Priority |
|---|---|---|
| SAF-1 | Users can report any profile or message | M |
| SAF-2 | A block stops all interaction and hides each user from the other | M |
| SAF-3 | Admins can review reports and warn or suspend users | M |
| SAF-4 | Every admin action and chat log access is recorded | M |
| SAF-5 | A grievance contact is published on the site | M |
| SAF-6 | Urgent reports, such as non-consensual intimate imagery, are handled within legal time limits | M |

## 4. External Interfaces
- **User interface:** responsive web pages for landing, sign-up, home, profile, friends, chat, crushes, notifications and admin.
- **Email service:** sends one-time codes and notifications.
- **API:** REST over HTTPS with JSON.
- **Real-time:** secure WebSockets for anonymous and friend chat.

## 5. Non-functional Requirements
| ID | Area | Requirement |
|---|---|---|
| NFR-1 | Performance | 95% of API requests finish within 500 ms with 200 concurrent users |
| NFR-2 | Security | All traffic uses TLS; secrets are never stored in the code repository |
| NFR-3 | Security | Permissions are enforced on the server for every request |
| NFR-4 | Security | Login codes are stored hashed, and code requests and attempts are rate limited |
| NFR-5 | Security | Protection against SQL injection, XSS and CSRF |
| NFR-6 | Privacy | Collect only necessary data and state how long it is kept |
| NFR-7 | Reliability | Daily database backups, with a restore test before launch |
| NFR-8 | Usability | Core actions work on a 360 px wide screen |
| NFR-9 | Maintainability | Automated tests cover authentication, permissions, sharing rules and crush matching |

## 6. System Design Overview

### 6.1 Proposed stack
| Layer | Choice |
|---|---|
| Frontend | Next.js |
| Backend | Node.js |
| Database | PostgreSQL |
| Real-time | WebSockets |
| Cache | Redis, only if measurements show a need |

### 6.2 Main entities
| Entity | Key fields |
|---|---|
| Campus | id, name, city, email_domain |
| User | id, campus_id, email, role, year, status |
| Profile | user_id, name, branch, skills, visibility settings |
| Friendship | requester_id, receiver_id, status |
| Block | blocker_id, blocked_id |
| SharingRule | owner_id, friend_id, visible_fields |
| ChatSession | id, user_a, user_b, type, started_at, ended_at |
| Message | id, session_id, sender_id, body, sent_at |
| Crush | from_id, to_id |
| Match | user_a, user_b, created_at |
| Report | id, reporter_id, target_type, target_id, status |
| AuditLog | id, admin_id, action, created_at |

## 7. Legal and Compliance
Obtain legal review before public launch, covering:
- the Digital Personal Data Protection Act, 2023 and Rules, 2025
- the IT intermediary rules, including takedown and grievance timelines
- age verification
- institute rules on names, logos and student data

## 8. Release Plan
| Milestone | Deliverable |
|---|---|
| M1 | Authentication, profiles, block and report, basic admin |
| M2 | Friend requests and per-friend sharing |
| M3 | Friend chat |
| M4 | Anonymous chat with filters |
| M5 | Secret crush and closed beta |

## 9. Acceptance Criteria
- All **M** requirements pass testing.
- A non-campus email cannot create an account.
- Blocked and unauthorised users cannot reach restricted data through the API.
- Account deletion works from start to finish.
- The privacy notice, terms and grievance contact are published.

## 10. Success Measures
Demonstrate with automated and load tests: correct permission checks, single crush matches under concurrency, and reliable chat delivery. Report only measured results.
