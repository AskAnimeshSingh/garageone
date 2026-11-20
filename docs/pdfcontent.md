
4
Workshop Web Panel — Product Requirements
Document (PRD):
1-The panel shall integrate five business modules:
1. Repair Order & Operations
2. Purchase & Parts Inventory
3. Accounting
4. Human Resource Management
5. Customer Relationship Management (CRM) & Marketing
2-The Workshop Panel shall support the following 11 user roles:
1. Owner
2. Workshop in-charge
3. Service Advisor
4. Workshop Controller
5. Receptionist
6. Customer Relationship Management & Marketing executive
7. Parts & Purchasing In-Charge
8. Workshop Parts advisor
9. Parts Counter Sales Advisor
10. HR
11. Accountant / Cashier
Note:
-The system can allow to create,delete or join more than role features for each role
-Technicians and QC Testers have their own dedicated portals.Their data and workflows shall
integrate with the Workshop Panel
-User Role Requirements
-Each role shall have its own relevant dashboard.
-The system shall support configurable permissions.
-One employee may have multiple assigned roles.
-Different branch permissions may be assigned where appropriate.
-The system shall allow authorized administrators to create, edit, duplicate, deactivate, and
delete custom job roles based on each workshop's organizational structure and operational
requirements, with the ability to assign specific permissions to each role.
-Menus, actions, dashboards, and reports shall follow the user's assigned permissions.
3-The leftside panel should be hold GarageOne Logo,with upper Navy shaded color,and
the rest is gray color
4-The Workshop Panel shall use a Dual Sidebar / Two-Column Sidebar layout inspired by:
https://keenthemes.com/metronic/tailwind/react/demo4/
Level 1— Primary Sidebar
The primary sidebar shall display the main modules using recognizable icons:
● Operations module
● Parts & Purchasing module
● Accounting module
● Human Resources module
● CRM & Marketing module
Level 2 —Secondary Sidebar
The secondary sidebar shall display the menus and submenus of the selected
module,dashboard,reports,settings
Level 3 — Horizontal Flyout Submenus
Sidebar Behavior
● The secondary sidebar submenus shall expand horizontally to the right as flyout menus,
without shifting the main content.
● The secondary sidebars shall automatically appear when the user hovers over the left
edge(Primary bar) of the screen and hide when the mouse moves away or a menu item
is selected,
● The main content area shall expand when navigation is collapsed.
● Nested menus shall be supported.
● The selected module and active page must be highlighted.
● The navigation system shall automatically adapt to desktop, laptop, tablet, and mobile
screen sizes, maintaining a visible primary icon sidebar where space allows and
providing touch-based navigation on devices that do not support mouse hover.
● Menus shall follow user-role and subscription permissions.
● Notifications and dashboard widgets shall link directly to related pages and records.
5-Top Header Bar:
The header shall contain:
● Current Garage / Branch Name
● Global Smart Search
● Notifications
● Quick Actions
● Shortcuts
● User Profile
6-Common Dashboard Requirements
All role-based dashboards shall support relevant combinations of:
● KPI Cards
● Charts and Graphs
● Tables and Lists
● Alerts and Notifications
● Tasks Requiring Attention
● Quick Actions
● Reports
● Shortcuts
Dashboard Filters:Applicable dashboards shall provide:
● Today
● Yesterday
● This Week
● This Month
● Last Month
● Custom Date Range
● Authorized Branch Selection
● Relevant Employee or Department Filters
Dashboard Customization:Authorized users shall be able to:
● Add and remove permitted widgets.
● Rearrange widgets.
● Resize supported widgets.
● Choose supported chart types.
● Apply and save filters.
● Add personalized shortcuts.
● Save frequently used reports.
● Restore the default dashboard.
● Retain preferences and customization ,automatically display the same customized
dashboard, without requiring the user to configure it again.
● Supported chart options may include Bar, Line, Donut, Pie, Area, Progress/Gauge, and
Table views.
Interactive Dashboards
● KPI cards and widgets should open relevant detailed records.
● Charts should support drill-down where applicable.
● Alerts should navigate to the related action or record.
● Exported reports shall respect user permissions.
● Data definitions and calculation methods must be consistent.