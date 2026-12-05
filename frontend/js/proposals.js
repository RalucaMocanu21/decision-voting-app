const API_URL =
    "http://127.0.0.1:8000";



const loggedUser =
    JSON.parse(
        localStorage.getItem(
            "loggedUser"
        )
    );


const accessToken =
    localStorage.getItem(
        "accessToken"
    );


if (
    !loggedUser ||
    !accessToken
) {

    localStorage.removeItem(
        "loggedUser"
    );

    localStorage.removeItem(
        "accessToken"
    );

    window.location.href =
        "login.html";
}



function getAuthHeaders() {

    return {
        "Content-Type":
            "application/json",

        "Authorization":
            `Bearer ${accessToken}`
    };
}



function handleUnauthorized(
    response
) {

    if (
        response.status ===
        401
    ) {

        localStorage.removeItem(
            "loggedUser"
        );

        localStorage.removeItem(
            "accessToken"
        );

        window.location.href =
            "login.html";

        return true;
    }


    return false;
}



function getErrorMessage(
    data,
    fallback
) {

    if (!data) {
        return fallback;
    }


    return (
        data.message ||
        data.detail ||
        fallback
    );
}



const userRole =
    String(
        loggedUser.role
    )
        .trim()
        .toLowerCase();



const welcomeText =
    document.getElementById(
        "welcomeText"
    );


if (
    welcomeText
) {

    const teamName =
        loggedUser.team_name
            ? ` • ${loggedUser.team_name}`
            : "";


    welcomeText.innerText =
        `Welcome, ${loggedUser.full_name} (${loggedUser.role})${teamName}`;
}



const managerRoles = [
    "team_leader",
    "manager",
    "admin"
];


const createProposalBtn =
    document.getElementById(
        "createProposalBtn"
    );


const addMemberBtn =
    document.getElementById(
        "addMemberBtn"
    );


if (
    !managerRoles.includes(
        userRole
    )
) {

    if (
        createProposalBtn
    ) {

        createProposalBtn.style.display =
            "none";
    }


    if (
        addMemberBtn
    ) {

        addMemberBtn.style.display =
            "none";
    }
}



function logout() {

    localStorage.removeItem(
        "loggedUser"
    );

    localStorage.removeItem(
        "accessToken"
    );

    localStorage.removeItem(
        "suggestionToConvert"
    );


    window.location.href =
        "login.html";
}



let allProposals =
    [];


let currentFilter =
    "all";



function showAddMemberForm() {

    if (
        !managerRoles.includes(
            userRole
        )
    ) {

        return;
    }


    const section =
        document.getElementById(
            "addMemberSection"
        );


    if (
        section
    ) {

        section.style.display =
            "block";


        const nameInput =
            document.getElementById(
                "newMemberName"
            );


        if (
            nameInput
        ) {

            nameInput.focus();
        }
    }
}



function hideAddMemberForm() {

    const section =
        document.getElementById(
            "addMemberSection"
        );


    if (
        section
    ) {

        section.style.display =
            "none";
    }


    const message =
        document.getElementById(
            "addMemberMessage"
        );


    if (
        message
    ) {

        message.innerHTML =
            "";
    }
}



function isValidEmail(
    email
) {

    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
        email
    );
}



async function addTeamMember() {

    const nameInput =
        document.getElementById(
            "newMemberName"
        );


    const emailInput =
        document.getElementById(
            "newMemberEmail"
        );


    const messageDiv =
        document.getElementById(
            "addMemberMessage"
        );


    if (
        !nameInput ||
        !emailInput ||
        !messageDiv
    ) {

        return;
    }


    const fullName =
        nameInput.value.trim();


    const email =
        emailInput.value
            .trim()
            .toLowerCase();



    if (!fullName) {

        messageDiv.innerHTML = `
            <div class="alert alert-danger">
                Please enter the member's full name.
            </div>
        `;

        return;
    }



    if (!email) {

        messageDiv.innerHTML = `
            <div class="alert alert-danger">
                Please enter the member's email.
            </div>
        `;

        return;
    }


    if (
        !isValidEmail(
            email
        )
    ) {

        messageDiv.innerHTML = `
            <div class="alert alert-danger">
                Please enter a valid email address.
            </div>
        `;

        return;
    }


    try {

        const response =
            await fetch(
                `${API_URL}/team-members`,
                {
                    method:
                        "POST",

                    headers:
                        getAuthHeaders(),

                    body:
                        JSON.stringify({
                            full_name:
                                fullName,

                            email:
                                email
                        })
                }
            );


        if (
            handleUnauthorized(
                response
            )
        ) {
            return;
        }


        const data =
            await response.json();


        if (
            !response.ok
        ) {

            messageDiv.innerHTML = `
                <div class="alert alert-danger">
                    ${getErrorMessage(
                        data,
                        "Could not add team member."
                    )}
                </div>
            `;

            return;
        }


        if (
            data.status ===
            "success"
        ) {

            let teamText =
                "";


            if (
                data.member &&
                data.member.team_name
            ) {

                teamText = `
                    <div class="mt-1">
                        Team:
                        <strong>
                            ${data.member.team_name}
                        </strong>
                    </div>
                `;
            }


            messageDiv.innerHTML = `
                <div class="alert alert-success">

                    <div>
                        Team member added successfully.
                    </div>

                    ${teamText}

                    <div class="mt-1">
                        The member can now activate the account
                        using <strong>${email}</strong>.
                    </div>

                </div>
            `;


            nameInput.value =
                "";


            emailInput.value =
                "";


        } else {

            messageDiv.innerHTML = `
                <div class="alert alert-danger">
                    ${getErrorMessage(
                        data,
                        "Could not add team member."
                    )}
                </div>
            `;
        }


    } catch (error) {

        console.error(
            "ADD MEMBER ERROR:",
            error
        );


        messageDiv.innerHTML = `
            <div class="alert alert-danger">
                Server connection error.
            </div>
        `;
    }
}



async function loadProposals() {

    const container =
        document.getElementById(
            "proposalsContainer"
        );


    if (
        !container
    ) {

        return;
    }


    try {

        const response =
            await fetch(
                `${API_URL}/proposals`,
                {
                    method:
                        "GET",

                    headers:
                        getAuthHeaders()
                }
            );


        if (
            handleUnauthorized(
                response
            )
        ) {

            return;
        }


        const data =
            await response.json();


        if (
            !response.ok
        ) {

            container.innerHTML = `
                <div class="col-12">

                    <div class="alert alert-danger">

                        ${getErrorMessage(
                            data,
                            "Failed to load proposals."
                        )}

                    </div>

                </div>
            `;

            return;
        }


        if (
            !Array.isArray(
                data
            )
        ) {

            container.innerHTML = `
                <div class="col-12">

                    <div class="alert alert-danger">
                        Invalid proposal response.
                    </div>

                </div>
            `;

            return;
        }


        allProposals =
            data;


        updateStatistics();


        displayProposals(
            currentFilter
        );


    } catch (error) {

        console.error(
            "LOAD PROPOSALS ERROR:",
            error
        );


        container.innerHTML = `
            <div class="col-12">

                <div class="alert alert-danger">
                    Failed to load proposals.
                </div>

            </div>
        `;
    }
}



function displayProposals(
    filter
) {

    const container =
        document.getElementById(
            "proposalsContainer"
        );


    if (
        !container
    ) {

        return;
    }


    container.innerHTML =
        "";


    let proposals =
        allProposals;


    if (
        filter !==
        "all"
    ) {

        proposals =
            allProposals.filter(
                proposal =>
                    proposal.status ===
                    filter
            );
    }


    if (
        proposals.length ===
        0
    ) {

        container.innerHTML = `
            <div class="col-12">

                <div class="alert alert-info">
                    No proposals found.
                </div>

            </div>
        `;

        return;
    }


    proposals.forEach(
        proposal => {

            const statusColor =
                getProposalBadgeColor(
                    proposal.status
                );


            const statusText =
                formatProposalStatus(
                    proposal.status
                );


            const votingTime =
                getVotingTimeInfo(
                    proposal
                );


            container.innerHTML += `

                <div
                    class="col-md-6 col-lg-4 mb-4"
                >

                    <div
                        class="card h-100 shadow-sm border-0"
                    >

                        <div
                            class="card-body d-flex flex-column"
                        >


                            <div
                                class="d-flex justify-content-between mb-3"
                            >

                                <span
                                    class="badge bg-${statusColor}"
                                >
                                    ${statusText}
                                </span>


                                <span
                                    class="text-muted small"
                                >
                                    ${formatVoteType(
                                        proposal.vote_type
                                    )}
                                </span>

                            </div>


                            <h5 class="card-title">
                                ${proposal.title}
                            </h5>


                            <p
                                class="card-text text-muted"
                            >
                                ${proposal.description || ""}
                            </p>


                            ${
                                votingTime
                                    ? `
                                        <div class="mb-3">
                                            ${votingTime}
                                        </div>
                                    `
                                    : ""
                            }


                            <div class="mt-auto">


                                <hr>


                                <p class="small mb-1">

                                    <strong>
                                        Created by:
                                    </strong>

                                    ${proposal.created_by}

                                </p>


                                <p class="small mb-1">

                                    <strong>
                                        Team:
                                    </strong>

                                    ${proposal.team_name}

                                </p>


                                <p class="small mb-3">

                                    <strong>
                                        Minimum votes:
                                    </strong>

                                    ${proposal.minimum_votes}

                                </p>


                                <a
                                    href="proposal.html?id=${proposal.id}"
                                    class="btn btn-primary w-100"
                                >
                                    View Proposal
                                </a>


                            </div>


                        </div>


                    </div>


                </div>
            `;
        }
    );
}



function filterProposals(
    proposalStatus,
    button
) {

    currentFilter =
        proposalStatus;


    const buttons =
        document.querySelectorAll(
            '[onclick^="filterProposals"]'
        );


    buttons.forEach(
        item => {

            item.classList.remove(
                "active"
            );
        }
    );


    if (
        button
    ) {

        button.classList.add(
            "active"
        );
    }


    displayProposals(
        proposalStatus
    );
}



function updateStatistics() {

    const active =
        allProposals.filter(
            proposal =>
                proposal.status ===
                "proposed"
        ).length;


    const review =
        allProposals.filter(
            proposal =>
                proposal.status ===
                "in_review"
        ).length;


    const approved =
        allProposals.filter(
            proposal =>
                proposal.status ===
                "approved"
        ).length;


    const contested =
        allProposals.filter(
            proposal =>
                proposal.status ===
                "contested"
        ).length;


    setText(
        "activeCount",
        active
    );


    setText(
        "reviewCount",
        review
    );


    setText(
        "approvedCount",
        approved
    );


    setText(
        "contestedCount",
        contested
    );
}



function setText(
    id,
    value
) {

    const element =
        document.getElementById(
            id
        );


    if (
        element
    ) {

        element.innerText =
            value;
    }
}



function getProposalBadgeColor(
    statusValue
) {

    if (
        statusValue ===
        "proposed"
    ) {
        return "primary";
    }


    if (
        statusValue ===
        "in_review"
    ) {
        return "info";
    }


    if (
        statusValue ===
        "approved"
    ) {
        return "success";
    }


    if (
        statusValue ===
        "rejected"
    ) {
        return "danger";
    }


    if (
        statusValue ===
        "contested"
    ) {
        return "warning";
    }


    return "secondary";
}



function formatProposalStatus(
    statusValue
) {

    if (
        statusValue ===
        "proposed"
    ) {
        return "Active";
    }


    if (
        statusValue ===
        "in_review"
    ) {
        return "In Review";
    }


    if (
        statusValue ===
        "approved"
    ) {
        return "Approved";
    }


    if (
        statusValue ===
        "rejected"
    ) {
        return "Rejected";
    }


    if (
        statusValue ===
        "contested"
    ) {
        return "Contested";
    }


    return statusValue;
}


function formatVoteType(
    voteType
) {

    if (
        voteType ===
        "yes_no"
    ) {

        return "Yes / No";
    }


    if (
        voteType ===
        "pro_contra"
    ) {

        return "Pro / Contra";
    }


    if (
        voteType ===
        "a_b"
    ) {

        return "A / B";
    }


    if (
        voteType ===
        "multiple"
    ) {

        return "Multiple Choice";
    }


    if (
        voteType ===
        "task_assignment"
    ) {

        return "Task Assignment";
    }


    return voteType;
}



function getVotingTimeInfo(
    proposal
) {

    if (
        proposal.status !==
        "proposed"
    ) {

        return "";
    }


    if (
        !proposal.end_date
    ) {

        return "";
    }


    const endDate =
        new Date(
            proposal.end_date
        );


    const now =
        new Date();


    const difference =
        endDate.getTime()
        -
        now.getTime();


    if (
        difference <= 0
    ) {

        return `
            <span
                class="badge bg-danger"
            >
                Voting period ended
            </span>
        `;
    }


    const totalMinutes =
        Math.floor(
            difference /
            (1000 * 60)
        );


    const days =
        Math.floor(
            totalMinutes /
            (60 * 24)
        );


    const hours =
        Math.floor(
            (
                totalMinutes %
                (60 * 24)
            ) / 60
        );


    const minutes =
        totalMinutes %
        60;


    let timeText =
        "";


    if (
        days > 0
    ) {

        timeText =
            `${days}d ${hours}h`;

    } else {

        timeText =
            `${hours}h ${minutes}m`;
    }


    return `
        <span
            class="badge bg-warning text-dark"
        >
            Voting ends in ${timeText}
        </span>
    `;
}



async function loadNotificationCount() {

    const badge =
        document.getElementById(
            "notificationBadge"
        );


    if (
        !badge
    ) {

        return;
    }


    try {

        const response =
            await fetch(
                `${API_URL}/notifications/unread-count`,
                {
                    method:
                        "GET",

                    headers:
                        getAuthHeaders()
                }
            );


        if (
            handleUnauthorized(
                response
            )
        ) {

            return;
        }


        const data =
            await response.json();


        if (
            response.ok &&
            data.status ===
                "success" &&
            data.count > 0
        ) {

            badge.innerText =
                data.count;


            badge.style.display =
                "inline-block";


        } else {

            badge.style.display =
                "none";
        }


    } catch (error) {

        console.error(
            "NOTIFICATION COUNT ERROR:",
            error
        );
    }
}




async function loadNotifications() {

    const container =
        document.getElementById(
            "notificationsContainer"
        );


    if (
        !container
    ) {

        return;
    }


    try {

        const response =
            await fetch(
                `${API_URL}/notifications`,
                {
                    method:
                        "GET",

                    headers:
                        getAuthHeaders()
                }
            );


        if (
            handleUnauthorized(
                response
            )
        ) {

            return;
        }


        const data =
            await response.json();


        container.innerHTML =
            "";


        if (
            !response.ok ||
            data.status !==
                "success"
        ) {

            container.innerHTML = `
                <div class="alert alert-danger">

                    ${getErrorMessage(
                        data,
                        "Could not load notifications."
                    )}

                </div>
            `;

            return;
        }


        const notifications =
            data.notifications ||
            [];


        if (
            notifications.length ===
            0
        ) {

            container.innerHTML = `
                <div class="text-muted">
                    No notifications.
                </div>
            `;

            return;
        }


        notifications.forEach(
            notification => {

                const createdAt =
                    notification.created_at
                        ? new Date(
                            notification.created_at
                        ).toLocaleString()
                        : "";


                const unreadClass =
                    notification.is_read
                        ? ""
                        : "border-primary";


                container.innerHTML += `

                    <div
                        class="border rounded-3 p-3 mb-2 ${unreadClass}"
                        style="cursor: pointer;"
                        onclick="openNotification(
                            ${notification.id},
                            '${notification.notification_type}',
                            ${notification.related_id}
                        )"
                    >


                        <div
                            class="d-flex justify-content-between align-items-start"
                        >


                            <strong>
                                ${notification.title}
                            </strong>


                            ${
                                notification.is_read
                                    ? ""
                                    : `
                                        <span
                                            class="badge bg-primary"
                                        >
                                            New
                                        </span>
                                    `
                            }


                        </div>


                        <p class="mb-1 mt-2">
                            ${notification.message}
                        </p>


                        <small class="text-muted">
                            ${createdAt}
                        </small>


                    </div>
                `;
            }
        );


    } catch (error) {

        console.error(
            "LOAD NOTIFICATIONS ERROR:",
            error
        );
    }
}



function toggleNotifications() {

    const dropdown =
        document.getElementById(
            "notificationDropdown"
        );


    if (
        !dropdown
    ) {

        return;
    }


    if (
        dropdown.style.display ===
        "block"
    ) {

        dropdown.style.display =
            "none";


    } else {

        dropdown.style.display =
            "block";


        loadNotifications();
    }
}



async function markNotificationRead(
    notificationId
) {

    try {

        const response =
            await fetch(
                `${API_URL}/notifications/${notificationId}/read`,
                {
                    method:
                        "PUT",

                    headers:
                        getAuthHeaders()
                }
            );


        if (
            handleUnauthorized(
                response
            )
        ) {

            return;
        }


        await response.json();


        loadNotificationCount();


    } catch (error) {

        console.error(
            "MARK NOTIFICATION ERROR:",
            error
        );
    }
}



async function markAllNotificationsRead() {

    try {

        const response =
            await fetch(
                `${API_URL}/notifications/read-all`,
                {
                    method:
                        "PUT",

                    headers:
                        getAuthHeaders()
                }
            );


        if (
            handleUnauthorized(
                response
            )
        ) {

            return;
        }


        const data =
            await response.json();


        if (
            response.ok &&
            data.status ===
                "success"
        ) {

            loadNotifications();

            loadNotificationCount();
        }


    } catch (error) {

        console.error(
            "MARK ALL READ ERROR:",
            error
        );
    }
}



async function openNotification(
    notificationId,
    notificationType,
    relatedId
) {

    await markNotificationRead(
        notificationId
    );


    if (
        notificationType ===
        "suggestion"
    ) {

        window.location.href =
            "suggestions.html";

        return;
    }


    if (
        notificationType ===
            "proposal" &&
        relatedId
    ) {

        window.location.href =
            `proposal.html?id=${relatedId}`;

        return;
    }
}




loadProposals();

loadNotificationCount();



setInterval(
    () => {

        loadProposals();

    },
    5000
);


setInterval(
    () => {

        loadNotificationCount();

    },
    5000
);