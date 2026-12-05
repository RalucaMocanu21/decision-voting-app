const API_URL = "http://127.0.0.1:8000";



const loggedUser = JSON.parse(
    localStorage.getItem("loggedUser")
);

const accessToken =
    localStorage.getItem("accessToken");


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
        response.status === 401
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



const urlParams =
    new URLSearchParams(
        window.location.search
    );


const proposalId =
    urlParams.get("id");


const fromSuggestion =
    urlParams.get(
        "fromSuggestion"
    );




let selectedOptionId =
    null;

let currentVoteType =
    null;

let chartInstance =
    null;

let currentProposal =
    null;

let currentVisibility =
    null;

let suggestionToConvert =
    null;




const createSection =
    document.getElementById(
        "createProposalSection"
    );


const viewSection =
    document.getElementById(
        "viewProposalSection"
    );




if (proposalId) {

    if (createSection) {

        createSection.style.display =
            "none";
    }


    if (viewSection) {

        viewSection.style.display =
            "block";
    }


    loadProposal();

    loadResults();


} else {

    if (
        loggedUser.role !==
            "team_leader" &&
        loggedUser.role !==
            "manager" &&
        loggedUser.role !==
            "admin"
    ) {

        alert(
            "Only team leaders, managers or admins can create proposals."
        );

        window.location.href =
            "dashboard.html";
    }


    if (createSection) {

        createSection.style.display =
            "block";
    }


    if (viewSection) {

        viewSection.style.display =
            "none";
    }
}




if (
    !proposalId &&
    fromSuggestion === "1"
) {

    const storedSuggestion =
        localStorage.getItem(
            "suggestionToConvert"
        );


    if (storedSuggestion) {

        try {

            suggestionToConvert =
                JSON.parse(
                    storedSuggestion
                );


            const titleInput =
                document.getElementById(
                    "title"
                );


            const descriptionInput =
                document.getElementById(
                    "description"
                );


            if (titleInput) {

                titleInput.value =
                    suggestionToConvert.title ||
                    "";
            }


            if (descriptionInput) {

                descriptionInput.value =
                    suggestionToConvert.message ||
                    "";
            }


        } catch (error) {

            console.error(
                "INVALID SUGGESTION DATA:",
                error
            );


            localStorage.removeItem(
                "suggestionToConvert"
            );
        }
    }
}




function addOptionInput() {

    const container =
        document.getElementById(
            "optionsInputs"
        );


    if (!container) {
        return;
    }


    const input =
        document.createElement(
            "input"
        );


    input.type =
        "text";


    input.className =
        "form-control mb-2 option-input";


    input.placeholder =
        "New option / task";


    container.appendChild(
        input
    );
}



const proposalForm =
    document.getElementById(
        "proposalForm"
    );


if (proposalForm) {

    proposalForm.addEventListener(
        "submit",
        async function(event) {

            event.preventDefault();


            const createMessage =
                document.getElementById(
                    "createMessage"
                );


           

            const optionInputs =
                document.querySelectorAll(
                    ".option-input"
                );


            const options = [];


            optionInputs.forEach(
                input => {

                    const value =
                        input.value.trim();


                    if (
                        value !== ""
                    ) {

                        options.push(
                            value
                        );
                    }
                }
            );


            if (
                options.length < 2
            ) {

                createMessage.innerHTML = `
                    <div class="alert alert-danger">
                        A proposal must have at least two options.
                    </div>
                `;

                return;
            }


           

            const endDateValue =
                document.getElementById(
                    "endDate"
                ).value;


            if (!endDateValue) {

                createMessage.innerHTML = `
                    <div class="alert alert-danger">
                        Please select an end date.
                    </div>
                `;

                return;
            }


         

            const selectedVoteType =
                document.getElementById(
                    "voteTypeInput"
                ).value;


            const selectedVisibility =
                document.getElementById(
                    "visibilityInput"
                ).value;


            if (
                selectedVoteType ===
                    "task_assignment" &&
                selectedVisibility ===
                    "anonymous"
            ) {

                createMessage.innerHTML = `
                    <div class="alert alert-danger">
                        Task Assignment cannot use anonymous voting.
                    </div>
                `;

                return;
            }


           

            const proposalData = {

                title:
                    document.getElementById(
                        "title"
                    ).value.trim(),

                description:
                    document.getElementById(
                        "description"
                    ).value.trim(),

                vote_type:
                    selectedVoteType,

                visibility:
                    selectedVisibility,

                weighted_vote:
                    document.getElementById(
                        "weightedVote"
                    ).checked,

                minimum_votes:
                    parseInt(
                        document.getElementById(
                            "minimumVotes"
                        ).value
                    ),

                end_date:
                    new Date(
                        endDateValue
                    ).toISOString(),

                options:
                    options
            };


            try {

                const response =
                    await fetch(
                        `${API_URL}/proposals`,
                        {
                            method:
                                "POST",

                            headers:
                                getAuthHeaders(),

                            body:
                                JSON.stringify(
                                    proposalData
                                )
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


                if (!response.ok) {

                    createMessage.innerHTML = `
                        <div class="alert alert-danger">
                            ${getErrorMessage(
                                data,
                                "Could not create proposal."
                            )}
                        </div>
                    `;

                    return;
                }


                if (
                    data.status ===
                    "success"
                ) {

                    if (
                        suggestionToConvert &&
                        suggestionToConvert.id
                    ) {

                        try {

                            await fetch(
                                `${API_URL}/suggestions/${suggestionToConvert.id}/converted`,
                                {
                                    method:
                                        "PUT",

                                    headers:
                                        getAuthHeaders()
                                }
                            );


                        } catch (error) {

                            console.error(
                                "SUGGESTION CONVERSION ERROR:",
                                error
                            );
                        }


                        localStorage.removeItem(
                            "suggestionToConvert"
                        );


                        suggestionToConvert =
                            null;
                    }


                    createMessage.innerHTML = `
                        <div class="alert alert-success">
                            Proposal created successfully.
                        </div>
                    `;


                    setTimeout(
                        () => {

                            window.location.href =
                                `proposal.html?id=${data.proposal_id}`;

                        },
                        800
                    );


                } else {

                    createMessage.innerHTML = `
                        <div class="alert alert-danger">
                            ${getErrorMessage(
                                data,
                                "Could not create proposal."
                            )}
                        </div>
                    `;
                }


            } catch (error) {

                console.error(
                    "CREATE PROPOSAL ERROR:",
                    error
                );


                createMessage.innerHTML = `
                    <div class="alert alert-danger">
                        Server error.
                    </div>
                `;
            }
        }
    );
}




async function loadProposal() {

    if (!proposalId) {
        return;
    }


    try {

        const response =
            await fetch(
                `${API_URL}/proposals/${proposalId}`,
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


        const proposal =
            await response.json();


        if (!response.ok) {

            alert(
                getErrorMessage(
                    proposal,
                    "You do not have access to this proposal."
                )
            );


            window.location.href =
                "dashboard.html";

            return;
        }


        currentProposal =
            proposal;


        currentVoteType =
            proposal.vote_type;


        currentVisibility =
            proposal.visibility;


      

        setElementText(
            "proposalTitle",
            proposal.title
        );


        setElementText(
            "proposalDescription",
            proposal.description
        );


       const voteTypeLabels = {
            "Yes/No": "Yes / No",
            "A/B": "A / B",
            "Multi-option": "Multiple Choice",
            "task_assignment": "Task Assignment"
        };


        setElementText(
            "voteType",
            voteTypeLabels[
                proposal.vote_type
            ] || proposal.vote_type
        );


        const visibilityLabels = {
            "public": "Public",
            "team": "Team Only",
            "anonymous": "Anonymous"
        };


        setElementText(
            "visibility",
            visibilityLabels[
                proposal.visibility
            ] || proposal.visibility
        );



        const anonymousVoteInfo =
            document.getElementById(
                "anonymousVoteInfo"
            );


        const submitVoteBtn =
            document.getElementById(
                "submitVoteBtn"
            );


        if (
            proposal.visibility ===
            "anonymous"
        ) {

            if (
                anonymousVoteInfo
            ) {

                anonymousVoteInfo.style.display =
                    "block";
            }


            if (
                submitVoteBtn
            ) {

                submitVoteBtn.innerText =
                    "Submit Anonymous Vote";
            }


        } else {

            if (
                anonymousVoteInfo
            ) {

                anonymousVoteInfo.style.display =
                    "none";
            }


            if (
                submitVoteBtn
            ) {

                submitVoteBtn.innerText =
                    "Submit Vote";
            }
        }


    

        setElementText(
            "weightedVoteText",
            proposal.weighted_vote
                ? "Yes"
                : "No"
        );


      

        const statusBadge =
            document.getElementById(
                "proposalStatus"
            );


        if (statusBadge) {

            statusBadge.innerText =
                formatProposalStatus(
                    proposal.status
                );


            statusBadge.className =
                `badge bg-${getProposalStatusColor(
                    proposal.status
                )}`;
        }


    

        const allowedRoles = [
            "team_leader",
            "manager",
            "admin"
        ];


        const userRole =
            String(
                loggedUser.role
            )
                .trim()
                .toLowerCase();


        const managerActions =
            document.getElementById(
                "managerActions"
            );


        if (
            managerActions
        ) {

            managerActions.style.display =
                allowedRoles.includes(
                    userRole
                )
                    ? "block"
                    : "none";
        }


      

        const contestFormSection =
            document.getElementById(
                "contestFormSection"
            );


        const contestAllowedStatuses = [
            "in_review",
            "approved",
            "rejected",
            "contested"
        ];


        if (
            contestFormSection
        ) {

            contestFormSection.style.display =
                (
                    userRole ===
                        "member" &&
                    contestAllowedStatuses.includes(
                        String(
                            proposal.status
                        )
                            .trim()
                            .toLowerCase()
                    )
                )
                    ? "block"
                    : "none";
        }


       

        const taskNameContainer =
            document.getElementById(
                "taskNameContainer"
            );


        const chartCard =
            document.getElementById(
                "chartCard"
            );


        if (
            proposal.vote_type ===
            "task_assignment"
        ) {

            setElementText(
                "voteSectionTitle",
                "Choose a Task"
            );


            setElementText(
                "resultsTitle",
                "Task Assignments"
            );


            if (
                taskNameContainer
            ) {

                taskNameContainer.style.display =
                    "none";
            }


            if (
                submitVoteBtn
            ) {

                submitVoteBtn.innerText =
                    "Assign to Task";
            }


            if (
                chartCard
            ) {

                chartCard.style.display =
                    "none";
            }


            setElementText(
                "weightedVoteText",
                "Not applicable"
            );


        } else {

            if (
                taskNameContainer
            ) {

                taskNameContainer.style.display =
                    "none";
            }


            if (
                chartCard
            ) {

                chartCard.style.display =
                    "block";
            }
        }



        const optionsContainer =
            document.getElementById(
                "optionsContainer"
            );


        if (
            optionsContainer
        ) {

            optionsContainer.innerHTML =
                "";


            selectedOptionId =
                null;


            proposal.options.forEach(
                option => {

                    const optionCard =
                        document.createElement(
                            "label"
                        );


                    optionCard.className =
                        "vote-option-card";


                    optionCard.setAttribute(
                        "for",
                        `voteOption-${option.id}`
                    );


                    optionCard.innerHTML = `

                        <input
                            class="vote-option-input"
                            type="radio"
                            id="voteOption-${option.id}"
                            name="voteOption"
                            value="${option.id}"
                        >

                        <span
                            class="vote-option-radio"
                        ></span>

                        <span
                            class="vote-option-label"
                        >
                            ${option.option_text}
                        </span>

                    `;


                    optionsContainer.appendChild(
                        optionCard
                    );


                    const radio =
                        optionCard.querySelector(
                            ".vote-option-input"
                        );


                    radio.addEventListener(
                        "change",
                        function() {

                            if (
                                this.checked
                            ) {

                                selectOption(
                                    Number(
                                        this.value
                                    )
                                );


                                document
                                    .querySelectorAll(
                                        ".vote-option-card"
                                    )
                                    .forEach(
                                        card => {

                                            card.classList.remove(
                                                "selected"
                                            );
                                        }
                                    );


                                optionCard.classList.add(
                                    "selected"
                                );


                                const voteMessage =
                                    document.getElementById(
                                        "voteMessage"
                                    );


                                if (
                                    voteMessage
                                ) {

                                    voteMessage.innerHTML =
                                        "";
                                }
                            }
                        }
                    );
                }
            );
        }


        loadContestations();


    } catch (error) {

        console.error(
            "LOAD PROPOSAL ERROR:",
            error
        );
    }
}




function setElementText(
    elementId,
    value
) {

    const element =
        document.getElementById(
            elementId
        );


    if (
        element
    ) {

        element.innerText =
            value;
    }
}




function formatProposalStatus(
    status
) {

    if (
        status ===
        "proposed"
    ) {
        return "Active";
    }


    if (
        status ===
        "in_review"
    ) {
        return "In Review";
    }


    if (
        status ===
        "approved"
    ) {
        return "Approved";
    }


    if (
        status ===
        "rejected"
    ) {
        return "Rejected";
    }


    if (
        status ===
        "contested"
    ) {
        return "Contested";
    }


    return status;
}


function getProposalStatusColor(
    status
) {

    if (
        status ===
        "proposed"
    ) {
        return "primary";
    }


    if (
        status ===
        "in_review"
    ) {
        return "info";
    }


    if (
        status ===
        "approved"
    ) {
        return "success";
    }


    if (
        status ===
        "rejected"
    ) {
        return "danger";
    }


    if (
        status ===
        "contested"
    ) {
        return "warning";
    }


    return "secondary";
}


function selectOption(
    optionId
) {

    selectedOptionId =
        Number(
            optionId
        );
}




async function submitVote() {

    const voteMessage =
        document.getElementById(
            "voteMessage"
        );


    const selectedRadio =
        document.querySelector(
            'input[name="voteOption"]:checked'
        );


    if (
        !selectedRadio
    ) {

        voteMessage.innerHTML = `
            <div class="alert alert-danger">
                ${
                    currentVoteType ===
                        "task_assignment"
                        ? "Please select a task."
                        : "Please select an option."
                }
            </div>
        `;

        return;
    }


    selectedOptionId =
        Number(
            selectedRadio.value
        );


    if (
        !Number.isInteger(
            selectedOptionId
        ) ||
        selectedOptionId <= 0
    ) {

        voteMessage.innerHTML = `
            <div class="alert alert-danger">
                Invalid option selected.
            </div>
        `;

        return;
    }


    try {

        let anonymousToken =
            null;


        if (
            currentVisibility ===
            "anonymous"
        ) {

            const tokenResponse =
                await fetch(
                    `${API_URL}/proposals/${proposalId}/anonymous-token`,
                    {
                        method:
                            "POST",

                        headers:
                            getAuthHeaders()
                    }
                );


            if (
                handleUnauthorized(
                    tokenResponse
                )
            ) {
                return;
            }


            const tokenData =
                await tokenResponse.json();


            if (
                !tokenResponse.ok ||
                tokenData.status !==
                    "success"
            ) {

                voteMessage.innerHTML = `
                    <div class="alert alert-danger">
                        ${getErrorMessage(
                            tokenData,
                            "Could not generate anonymous voting token."
                        )}
                    </div>
                `;

                return;
            }


            anonymousToken =
                tokenData.anonymous_token;
        }


        const votePayload = {

            option_id:
                selectedOptionId,

            anonymous_token:
                anonymousToken
        };


        const response =
            await fetch(
                `${API_URL}/proposals/${proposalId}/vote`,
                {
                    method:
                        "POST",

                    headers:
                        getAuthHeaders(),

                    body:
                        JSON.stringify(
                            votePayload
                        )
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

            voteMessage.innerHTML = `
                <div class="alert alert-danger">
                    ${getErrorMessage(
                        data,
                        currentVoteType ===
                            "task_assignment"
                            ? "Could not save task assignment."
                            : "Could not submit vote."
                    )}
                </div>
            `;

            return;
        }


        if (
            data.status ===
            "success"
        ) {

            let successMessage =
                "Vote submitted successfully.";


            if (
                currentVisibility ===
                "anonymous"
            ) {

                successMessage =
                    "Anonymous vote submitted successfully.";
            }


            if (
                currentVoteType ===
                "task_assignment"
            ) {

                successMessage =
                    "Task assignment saved successfully.";
            }


            voteMessage.innerHTML = `
                <div class="alert alert-success">
                    ${successMessage}
                </div>
            `;


            selectedOptionId =
                null;


            selectedRadio.checked =
                false;


            document
                .querySelectorAll(
                    ".vote-option-card"
                )
                .forEach(
                    card => {

                        card.classList.remove(
                            "selected"
                        );
                    }
                );


            loadResults();


        } else {

            voteMessage.innerHTML = `
                <div class="alert alert-danger">
                    ${getErrorMessage(
                        data,
                        currentVoteType ===
                            "task_assignment"
                            ? "Could not save task assignment."
                            : "Could not submit vote."
                    )}
                </div>
            `;
        }


    } catch (error) {

        console.error(
            "SUBMIT VOTE ERROR:",
            error
        );


        voteMessage.innerHTML = `
            <div class="alert alert-danger">
                ${
                    currentVoteType ===
                        "task_assignment"
                        ? "Failed to save task assignment."
                        : "Failed to submit vote."
                }
            </div>
        `;
    }
}




async function loadResults() {

    if (
        !proposalId
    ) {
        return;
    }


    try {

        const response =
            await fetch(
                `${API_URL}/proposals/${proposalId}/results`,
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

            console.error(
                "RESULTS ERROR:",
                data
            );

            return;
        }


        if (
            data.status &&
            data.status !==
                "success"
        ) {

            console.error(
                "RESULTS ERROR:",
                data
            );

            return;
        }


        const resultsContainer =
            document.getElementById(
                "resultsContainer"
            );


        if (
            !resultsContainer
        ) {
            return;
        }


        resultsContainer.innerHTML =
            "";


        const labels = [];

        const values = [];


        const results =
            data.results || [];


        results.forEach(
            result => {

                labels.push(
                    result.option_text
                );


                if (
                    currentProposal &&
                    currentProposal.weighted_vote
                ) {

                    values.push(
                        result.weighted_score
                    );

                } else {

                    values.push(
                        result.simple_votes
                    );
                }


                if (
                    data.vote_type ===
                    "task_assignment"
                ) {

                    const assignedUsers =
                        result.assigned_users ||
                        [];


                    const assignedUsersHtml =
                        assignedUsers.length > 0
                            ? `
                                <div class="mt-2">

                                    ${
                                        assignedUsers
                                            .map(
                                                user => `
                                                    <span
                                                        class="badge bg-light text-dark border me-1 mb-1"
                                                    >
                                                        ${user}
                                                    </span>
                                                `
                                            )
                                            .join("")
                                    }

                                </div>
                            `
                            : `
                                <div class="text-muted small mt-2">
                                    No members assigned yet.
                                </div>
                            `;


                    resultsContainer.innerHTML += `

                        <div
                            class="mb-4 p-3 border rounded-3"
                        >

                            <h5 class="mb-2">
                                ${result.option_text}
                            </h5>

                            ${assignedUsersHtml}

                        </div>
                    `;


                    return;
                }


                let weightedInfo =
                    "";


                if (
                    currentProposal &&
                    currentProposal.weighted_vote
                ) {

                    weightedInfo = `
                        |
                        Weighted Score:
                        ${result.weighted_score}
                    `;
                }


                resultsContainer.innerHTML += `

                    <div class="mb-3">

                        <h6>
                            ${result.option_text}
                        </h6>


                        <div class="progress">

                            <div
                                class="progress-bar"
                                style="width: ${result.percentage}%"
                            >
                                ${result.percentage}%
                            </div>

                        </div>


                        <small>

                            Votes:
                            ${result.simple_votes}

                            ${weightedInfo}

                        </small>

                    </div>
                `;
            }
        );


        if (
            data.vote_type !==
            "task_assignment"
        ) {

            renderChart(
                labels,
                values
            );
        }


    } catch (error) {

        console.error(
            "LOAD RESULTS ERROR:",
            error
        );
    }
}



function renderChart(
    labels,
    values
) {

    const ctx =
        document.getElementById(
            "resultsChart"
        );


    if (
        !ctx
    ) {
        return;
    }


    if (
        chartInstance
    ) {

        chartInstance.destroy();
    }


    let chartLabel =
        "Votes";


    if (
        currentProposal &&
        currentProposal.weighted_vote
    ) {

        chartLabel =
            "Weighted Score";
    }


    chartInstance =
        new Chart(
            ctx,
            {

                type:
                    "bar",

                data: {

                    labels:
                        labels,

                    datasets: [
                        {

                            label:
                                chartLabel,

                            data:
                                values
                        }
                    ]
                },

                options: {

                    responsive:
                        true,

                    animation: {

                        duration:
                            600
                    },

                    interaction: {

                        mode:
                            "index",

                        intersect:
                            false
                    },

                    scales: {

                        y: {

                            beginAtZero:
                                true,

                            ticks: {

                                precision:
                                    0
                            }
                        }
                    },

                    plugins: {

                        legend: {

                            display:
                                true
                        },

                        tooltip: {

                            enabled:
                                true
                        }
                    }
                }
            }
        );
}



async function closeProposal() {

    const managerMessage =
        document.getElementById(
            "managerMessage"
        );


    if (
        !confirm(
            "Are you sure you want to close this proposal?"
        )
    ) {
        return;
    }


    try {

        const response =
            await fetch(
                `${API_URL}/proposals/${proposalId}/close`,
                {
                    method:
                        "POST",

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
            data.status ===
            "success"
        ) {

            managerMessage.innerHTML = `
                <div class="alert alert-success">
                    ${data.message}
                </div>
            `;


            loadProposal();

            loadResults();


        } else {

            managerMessage.innerHTML = `
                <div class="alert alert-danger">
                    ${getErrorMessage(
                        data,
                        "Could not close proposal."
                    )}
                </div>
            `;
        }


    } catch (error) {

        console.error(
            "CLOSE PROPOSAL ERROR:",
            error
        );


        managerMessage.innerHTML = `
            <div class="alert alert-danger">
                Server error while closing proposal.
            </div>
        `;
    }
}



async function deleteProposal() {

    const confirmed = await showConfirmModal({
        icon: "🗑️",
        title: "Delete proposal?",
        message:
            "This proposal and all associated votes, contestations and results will be permanently deleted.",
        confirmText: "Delete Proposal",
        type: "danger"
    });


    if (!confirmed) {
        return;
    }


    try {

        const token =
            localStorage.getItem(
                "accessToken"
            );


        if (!token) {

            window.location.href =
                "login.html";

            return;
        }


        const response =
            await fetch(
                `${API_URL}/proposals/${proposalId}`,
                {
                    method: "DELETE",

                    headers: {
                        "Content-Type":
                            "application/json",

                        "Authorization":
                            `Bearer ${token}`
                    }
                }
            );


        let data = null;


        try {

            data =
                await response.json();

        } catch (error) {

            data = {};
        }


        if (response.status === 401) {

            localStorage.removeItem(
                "accessToken"
            );

            localStorage.removeItem(
                "loggedUser"
            );

            window.location.href =
                "login.html";

            return;
        }


        if (!response.ok) {

            showAppModal({
                icon: "⚠️",
                title: "Unable to delete proposal",
                message:
                    data.detail ||
                    data.message ||
                    "The proposal could not be deleted.",
                type: "danger"
            });

            return;
        }


        window.location.replace(
            "dashboard.html"
        );


    } catch (error) {

        console.error(
            "DELETE PROPOSAL ERROR:",
            error
        );


        showAppModal({
            icon: "⚠️",
            title: "Connection error",
            message:
                "The proposal could not be deleted. Please try again.",
            type: "danger"
        });
    }
}




function showEditForm() {

    if (
        !currentProposal
    ) {
        return;
    }


    const section =
        document.getElementById(
            "editProposalSection"
        );


    if (
        section
    ) {

        section.style.display =
            "block";
    }


    setInputValue(
        "editTitle",
        currentProposal.title
    );


    setInputValue(
        "editDescription",
        currentProposal.description
    );


    setInputValue(
        "editVoteType",
        currentProposal.vote_type
    );


    setInputValue(
        "editVisibility",
        currentProposal.visibility
    );


    setInputValue(
        "editMinimumVotes",
        currentProposal.minimum_votes
    );


    const weightedCheckbox =
        document.getElementById(
            "editWeightedVote"
        );


    if (
        weightedCheckbox
    ) {

        weightedCheckbox.checked =
            currentProposal.weighted_vote;
    }


    if (
        currentProposal.end_date
    ) {

        const endDate =
            new Date(
                currentProposal.end_date
            );


        const editEndDate =
            document.getElementById(
                "editEndDate"
            );


        if (
            editEndDate
        ) {

            editEndDate.value =
                endDate
                    .toISOString()
                    .slice(
                        0,
                        16
                    );
        }
    }


    const editOptionsInputs =
        document.getElementById(
            "editOptionsInputs"
        );


    if (
        editOptionsInputs
    ) {

        editOptionsInputs.innerHTML =
            "";


        currentProposal.options.forEach(
            option => {

                editOptionsInputs.innerHTML += `

                    <input
                        type="text"
                        class="form-control mb-2 edit-option-input"
                        value="${option.option_text}"
                    >
                `;
            }
        );
    }
}




function setInputValue(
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

        element.value =
            value ?? "";
    }
}



function hideEditForm() {

    const section =
        document.getElementById(
            "editProposalSection"
        );


    if (
        section
    ) {

        section.style.display =
            "none";
    }
}




function addEditOptionInput() {

    const container =
        document.getElementById(
            "editOptionsInputs"
        );


    if (
        !container
    ) {
        return;
    }


    const input =
        document.createElement(
            "input"
        );


    input.type =
        "text";


    input.className =
        "form-control mb-2 edit-option-input";


    input.placeholder =
        "New option / task";


    container.appendChild(
        input
    );
}




const editProposalForm =
    document.getElementById(
        "editProposalForm"
    );


if (
    editProposalForm
) {

    editProposalForm.addEventListener(
        "submit",
        async function(event) {

            event.preventDefault();


            const managerMessage =
                document.getElementById(
                    "managerMessage"
                );


            const optionInputs =
                document.querySelectorAll(
                    ".edit-option-input"
                );


            const options = [];


            optionInputs.forEach(
                input => {

                    const value =
                        input.value.trim();


                    if (
                        value !== ""
                    ) {

                        options.push(
                            value
                        );
                    }
                }
            );


            if (
                options.length < 2
            ) {

                managerMessage.innerHTML = `
                    <div class="alert alert-danger">
                        A proposal must have at least two options.
                    </div>
                `;

                return;
            }


            const editVoteType =
                document.getElementById(
                    "editVoteType"
                ).value;


            const editVisibility =
                document.getElementById(
                    "editVisibility"
                ).value;


            if (
                editVoteType ===
                    "task_assignment" &&
                editVisibility ===
                    "anonymous"
            ) {

                managerMessage.innerHTML = `
                    <div class="alert alert-danger">
                        Task Assignment cannot use anonymous voting.
                    </div>
                `;

                return;
            }


            const editEndDateValue =
                document.getElementById(
                    "editEndDate"
                ).value;


            if (
                !editEndDateValue
            ) {

                managerMessage.innerHTML = `
                    <div class="alert alert-danger">
                        Please select an end date.
                    </div>
                `;

                return;
            }


            const updatedProposal = {

                title:
                    document.getElementById(
                        "editTitle"
                    ).value.trim(),

                description:
                    document.getElementById(
                        "editDescription"
                    ).value.trim(),

                vote_type:
                    editVoteType,

                visibility:
                    editVisibility,

                weighted_vote:
                    document.getElementById(
                        "editWeightedVote"
                    ).checked,

                minimum_votes:
                    parseInt(
                        document.getElementById(
                            "editMinimumVotes"
                        ).value
                    ),

                end_date:
                    new Date(
                        editEndDateValue
                    ).toISOString(),

                options:
                    options
            };


            try {

                const response =
                    await fetch(
                        `${API_URL}/proposals/${proposalId}`,
                        {
                            method:
                                "PUT",

                            headers:
                                getAuthHeaders(),

                            body:
                                JSON.stringify(
                                    updatedProposal
                                )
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
                    data.status ===
                    "success"
                ) {

                    managerMessage.innerHTML = `
                        <div class="alert alert-success">
                            Proposal updated successfully.
                        </div>
                    `;


                    hideEditForm();


                    loadProposal();

                    loadResults();


                } else {

                    managerMessage.innerHTML = `
                        <div class="alert alert-danger">
                            ${getErrorMessage(
                                data,
                                "Could not update proposal."
                            )}
                        </div>
                    `;
                }


            } catch (error) {

                console.error(
                    "UPDATE PROPOSAL ERROR:",
                    error
                );


                managerMessage.innerHTML = `
                    <div class="alert alert-danger">
                        Server error while updating proposal.
                    </div>
                `;
            }
        }
    );
}



async function loadContestations() {

    if (
        !proposalId
    ) {
        return;
    }


    const container =
        document.getElementById(
            "contestationsContainer"
        );


    if (
        !container
    ) {
        return;
    }


    try {

        const response =
            await fetch(
                `${API_URL}/proposals/${proposalId}/contestations`,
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
            !response.ok
        ) {

            container.innerHTML = `
                <div class="alert alert-danger">
                    ${getErrorMessage(
                        data,
                        "Could not load contestations."
                    )}
                </div>
            `;

            return;
        }


        if (
            data.total_contestations ===
            0
        ) {

            container.innerHTML = `
                <div class="text-muted">
                    No contestations submitted yet.
                </div>
            `;

            return;
        }


        container.innerHTML = `
            <p class="fw-bold">
                Total contestations:
                ${data.total_contestations}
            </p>
        `;


        const contestations =
            data.contestations ||
            [];


        contestations.forEach(
            item => {

                container.innerHTML += `

                    <div
                        class="border rounded-3 p-3 mb-3"
                    >

                        <div
                            class="d-flex justify-content-between"
                        >

                            <strong>
                                ${item.user}
                            </strong>


                            <span
                                class="badge bg-secondary"
                            >
                                ${
                                    item.is_anonymous
                                        ? "Anonymous"
                                        : "Visible"
                                }
                            </span>

                        </div>


                        <p class="mb-0 mt-2">
                            ${item.reason}
                        </p>

                    </div>
                `;
            }
        );


    } catch (error) {

        console.error(
            "LOAD CONTESTATIONS ERROR:",
            error
        );
    }
}




async function submitContestation() {

    const reasonInput =
        document.getElementById(
            "contestReason"
        );


    const anonymousInput =
        document.getElementById(
            "anonymousContest"
        );


    const contestMessage =
        document.getElementById(
            "contestMessage"
        );


    const reason =
        reasonInput
            ? reasonInput.value.trim()
            : "";


    const isAnonymous =
        anonymousInput
            ? anonymousInput.checked
            : false;


    if (
        reason === ""
    ) {

        contestMessage.innerHTML = `
            <div class="alert alert-danger">
                Please enter a reason.
            </div>
        `;

        return;
    }


    try {

        let anonymousToken =
            null;


        if (
            isAnonymous
        ) {

            const tokenResponse =
                await fetch(
                    `${API_URL}/proposals/${proposalId}/anonymous-contestation-token`,
                    {
                        method:
                            "POST",

                        headers:
                            getAuthHeaders()
                    }
                );


            if (
                handleUnauthorized(
                    tokenResponse
                )
            ) {
                return;
            }


            const tokenData =
                await tokenResponse.json();


            if (
                !tokenResponse.ok ||
                tokenData.status !==
                    "success"
            ) {

                contestMessage.innerHTML = `
                    <div class="alert alert-danger">
                        ${getErrorMessage(
                            tokenData,
                            "Could not generate anonymous contestation token."
                        )}
                    </div>
                `;

                return;
            }


            anonymousToken =
                tokenData.anonymous_token;
        }


        const payload = {

            reason:
                reason,

            is_anonymous:
                isAnonymous,

            anonymous_token:
                anonymousToken
        };


        const response =
            await fetch(
                `${API_URL}/proposals/${proposalId}/contest`,
                {
                    method:
                        "POST",

                    headers:
                        getAuthHeaders(),

                    body:
                        JSON.stringify(
                            payload
                        )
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

            contestMessage.innerHTML = `
                <div class="alert alert-danger">
                    ${getErrorMessage(
                        data,
                        "Could not submit contestation."
                    )}
                </div>
            `;

            return;
        }


        if (
            data.status ===
            "success"
        ) {

            contestMessage.innerHTML = `
                <div class="alert alert-success">
                    ${data.message}
                </div>
            `;


            if (
                reasonInput
            ) {

                reasonInput.value =
                    "";
            }


            if (
                anonymousInput
            ) {

                anonymousInput.checked =
                    false;
            }


            loadContestations();

            loadProposal();


        } else {

            contestMessage.innerHTML = `
                <div class="alert alert-danger">
                    ${getErrorMessage(
                        data,
                        "Could not submit contestation."
                    )}
                </div>
            `;
        }


    } catch (error) {

        console.error(
            "SUBMIT CONTESTATION ERROR:",
            error
        );


        contestMessage.innerHTML = `
            <div class="alert alert-danger">
                Failed to submit contestation.
            </div>
        `;
    }
}



async function approveProposal() {

    await makeDecision(
        "approved"
    );
}



async function rejectProposal() {

    await makeDecision(
        "rejected"
    );
}




async function makeDecision(
    decision
) {

    try {

        const response =
            await fetch(
                `${API_URL}/proposals/${proposalId}/decision`,
                {
                    method:
                        "POST",

                    headers:
                        getAuthHeaders(),

                    body:
                        JSON.stringify({
                            decision:
                                decision,

                            comment:
                                ""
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


        const managerMessage =
            document.getElementById(
                "managerMessage"
            );


        if (
            !response.ok
        ) {

            if (
                managerMessage
            ) {

                managerMessage.innerHTML = `
                    <div class="alert alert-danger">
                        ${getErrorMessage(
                            data,
                            "Failed to update proposal status."
                        )}
                    </div>
                `;
            }

            return;
        }


        if (
            data.status ===
            "success"
        ) {

            if (
                managerMessage
            ) {

                managerMessage.innerHTML = `
                    <div class="alert alert-success">
                        ${data.message}
                    </div>
                `;
            }


            loadProposal();

            loadResults();


        } else {

            if (
                managerMessage
            ) {

                managerMessage.innerHTML = `
                    <div class="alert alert-danger">
                        ${getErrorMessage(
                            data,
                            "Failed to update proposal status."
                        )}
                    </div>
                `;
            }
        }


    } catch (error) {

        console.error(
            "DECISION ERROR:",
            error
        );


        const managerMessage =
            document.getElementById(
                "managerMessage"
            );


        if (
            managerMessage
        ) {

            managerMessage.innerHTML = `
                <div class="alert alert-danger">
                    Failed to update proposal status.
                </div>
            `;
        }
    }
}



function showAppModal({
    icon = "✓",
    title = "Information",
    message = "",
    type = "success"
}) {

    const overlay =
        document.getElementById("appModalOverlay");

    const modal =
        document.getElementById("appModal");

    const iconElement =
        document.getElementById("appModalIcon");

    const titleElement =
        document.getElementById("appModalTitle");

    const messageElement =
        document.getElementById("appModalMessage");

    const button =
        document.getElementById("appModalButton");


    if (!overlay) {
        return;
    }


    iconElement.textContent = icon;

    titleElement.textContent = title;

    messageElement.textContent = message;


    iconElement.className =
        `app-modal-icon ${type}`;

    button.className =
        `app-modal-button ${type}`;


    overlay.classList.add("show");

    document.body.classList.add(
        "modal-open"
    );


    requestAnimationFrame(() => {

        modal.classList.add("show");

    });
}


function closeAppModal() {

    const overlay =
        document.getElementById("appModalOverlay");

    const modal =
        document.getElementById("appModal");


    if (!overlay) {
        return;
    }


    modal.classList.remove("show");


    setTimeout(() => {

        overlay.classList.remove("show");

        document.body.classList.remove(
            "modal-open"
        );

    }, 180);
}


let confirmModalResolver = null;


function showConfirmModal({
    icon = "⚠️",
    title = "Are you sure?",
    message = "",
    confirmText = "Confirm",
    type = "danger"
}) {

    return new Promise((resolve) => {

        confirmModalResolver = resolve;


        const overlay =
            document.getElementById(
                "confirmModalOverlay"
            );

        const modal =
            overlay.querySelector(
                ".app-modal"
            );

        const iconElement =
            document.getElementById(
                "confirmModalIcon"
            );

        const titleElement =
            document.getElementById(
                "confirmModalTitle"
            );

        const messageElement =
            document.getElementById(
                "confirmModalMessage"
            );

        const confirmButton =
            document.getElementById(
                "confirmModalButton"
            );


        iconElement.textContent = icon;

        titleElement.textContent = title;

        messageElement.textContent = message;

        confirmButton.textContent =
            confirmText;


        iconElement.className =
            `app-modal-icon ${type}`;

        confirmButton.className =
            `app-modal-button ${type}`;


        overlay.classList.add("show");

        document.body.classList.add(
            "modal-open"
        );


        requestAnimationFrame(() => {

            modal.classList.add("show");

        });

    });
}


function resolveConfirmModal(result) {

    const overlay =
        document.getElementById(
            "confirmModalOverlay"
        );

    const modal =
        overlay.querySelector(
            ".app-modal"
        );


    modal.classList.remove("show");


    setTimeout(() => {

        overlay.classList.remove("show");

        document.body.classList.remove(
            "modal-open"
        );

    }, 180);


    if (confirmModalResolver) {

        confirmModalResolver(result);

        confirmModalResolver = null;
    }
}



setInterval(
    () => {

        if (
            proposalId
        ) {

            loadProposal();

            loadResults();
        }

    },
    5000
);