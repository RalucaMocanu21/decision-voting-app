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



const userRole =
    String(
        loggedUser.role
    )
        .trim()
        .toLowerCase();


const memberSuggestionSection =
    document.getElementById(
        "memberSuggestionSection"
    );


const suggestionsListTitle =
    document.getElementById(
        "suggestionsListTitle"
    );


const suggestionsSubtitle =
    document.getElementById(
        "suggestionsSubtitle"
    );



if (
    userRole === "member"
) {

    if (
        memberSuggestionSection
    ) {

        memberSuggestionSection.style.display =
            "block";
    }


    if (
        suggestionsListTitle
    ) {

        suggestionsListTitle.innerText =
            "My Suggestions";
    }


    if (
        suggestionsSubtitle
    ) {

        suggestionsSubtitle.innerText =
            "Send ideas to your team leader or manager for possible voting.";
    }
}



if (
    userRole === "team_leader" ||
    userRole === "manager" ||
    userRole === "admin"
) {

    if (
        memberSuggestionSection
    ) {

        memberSuggestionSection.style.display =
            "none";
    }


    if (
        suggestionsListTitle
    ) {

        suggestionsListTitle.innerText =
            "Team Suggestion Inbox";
    }


    if (
        suggestionsSubtitle
    ) {

        suggestionsSubtitle.innerText =
            "Review ideas submitted by members of your team.";
    }
}



async function submitSuggestion() {

    const titleInput =
        document.getElementById(
            "suggestionTitle"
        );


    const messageInput =
        document.getElementById(
            "suggestionMessage"
        );


    const resultContainer =
        document.getElementById(
            "suggestionMessageResult"
        );


    if (
        !titleInput ||
        !messageInput ||
        !resultContainer
    ) {

        return;
    }


    const title =
        titleInput.value.trim();


    const message =
        messageInput.value.trim();


    if (
        title === ""
    ) {

        resultContainer.innerHTML = `
            <div class="alert alert-danger">
                Please enter a suggestion title.
            </div>
        `;

        return;
    }


    if (
        message === ""
    ) {

        resultContainer.innerHTML = `
            <div class="alert alert-danger">
                Please enter a message.
            </div>
        `;

        return;
    }


    try {

        const response =
            await fetch(
                `${API_URL}/suggestions`,
                {
                    method:
                        "POST",

                    headers:
                        getAuthHeaders(),

                    body:
                        JSON.stringify({
                            title:
                                title,

                            message:
                                message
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

            resultContainer.innerHTML = `
                <div class="alert alert-danger">
                    ${getErrorMessage(
                        data,
                        "Could not send suggestion."
                    )}
                </div>
            `;

            return;
        }


        if (
            data.status ===
            "success"
        ) {

            resultContainer.innerHTML = `
                <div class="alert alert-success">
                    ${
                        data.message ||
                        "Suggestion sent successfully."
                    }
                </div>
            `;


            titleInput.value =
                "";


            messageInput.value =
                "";


            loadSuggestions();


        } else {

            resultContainer.innerHTML = `
                <div class="alert alert-danger">
                    ${getErrorMessage(
                        data,
                        "Could not send suggestion."
                    )}
                </div>
            `;
        }


    } catch (error) {

        console.error(
            "SUBMIT SUGGESTION ERROR:",
            error
        );


        resultContainer.innerHTML = `
            <div class="alert alert-danger">
                Could not send suggestion.
            </div>
        `;
    }
}



async function loadSuggestions() {

    const container =
        document.getElementById(
            "suggestionsContainer"
        );


    if (
        !container
    ) {
        return;
    }


    try {

        const response =
            await fetch(
                `${API_URL}/suggestions`,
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
                <div class="alert alert-danger">
                    ${getErrorMessage(
                        data,
                        "Could not load suggestions."
                    )}
                </div>
            `;

            return;
        }


        if (
            data.status !==
            "success"
        ) {

            container.innerHTML = `
                <div class="alert alert-danger">
                    ${getErrorMessage(
                        data,
                        "Could not load suggestions."
                    )}
                </div>
            `;

            return;
        }


        const suggestions =
            data.suggestions ||
            [];


        container.innerHTML =
            "";


        if (
            suggestions.length ===
            0
        ) {

            container.innerHTML = `
                <div class="text-muted">
                    No suggestions available.
                </div>
            `;

            return;
        }


        suggestions.forEach(
            suggestion => {

                const statusColor =
                    getSuggestionStatusColor(
                        suggestion.status
                    );


                let actionButtons =
                    "";


            

                if (
                    userRole ===
                        "team_leader" ||
                    userRole ===
                        "manager" ||
                    userRole ===
                        "admin"
                ) {

                    if (
                        suggestion.status ===
                        "pending"
                    ) {

                        actionButtons = `

                            <button
                                class="btn btn-success btn-sm me-2"
                                onclick="updateSuggestionStatus(
                                    ${suggestion.id},
                                    'accepted'
                                )"
                            >
                                Accept
                            </button>


                            <button
                                class="btn btn-danger btn-sm me-2"
                                onclick="updateSuggestionStatus(
                                    ${suggestion.id},
                                    'rejected'
                                )"
                            >
                                Reject
                            </button>
                        `;
                    }


                    if (
                        suggestion.status ===
                        "accepted"
                    ) {

                        actionButtons = `

                            <button
                                class="btn btn-primary btn-sm"
                                onclick="convertSuggestion(
                                    ${suggestion.id}
                                )"
                            >
                                Convert to Proposal
                            </button>
                        `;
                    }
                }


                const createdAt =
                    suggestion.created_at
                        ? new Date(
                            suggestion.created_at
                        ).toLocaleString()
                        : "";


                container.innerHTML += `

                    <div
                        class="border rounded-3 p-3 mb-3"
                    >

                        <div
                            class="d-flex justify-content-between align-items-start mb-2"
                        >

                            <div>

                                <h5 class="mb-1">
                                    ${suggestion.title}
                                </h5>


                                ${
                                    userRole !== "member"
                                        ? `
                                            <small
                                                class="text-muted"
                                            >
                                                From:
                                                ${suggestion.sender_name}
                                            </small>
                                        `
                                        : ""
                                }

                            </div>


                            <span
                                class="badge bg-${statusColor}"
                            >
                                ${formatSuggestionStatus(
                                    suggestion.status
                                )}
                            </span>

                        </div>


                        <p class="mb-2 mt-3">
                            ${suggestion.message}
                        </p>


                        ${
                            createdAt
                                ? `
                                    <small
                                        class="text-muted"
                                    >
                                        Sent:
                                        ${createdAt}
                                    </small>
                                `
                                : ""
                        }


                        ${
                            actionButtons
                                ? `
                                    <div class="mt-3">
                                        ${actionButtons}
                                    </div>
                                `
                                : ""
                        }

                    </div>
                `;
            }
        );


    } catch (error) {

        console.error(
            "LOAD SUGGESTIONS ERROR:",
            error
        );


        container.innerHTML = `
            <div class="alert alert-danger">
                Failed to load suggestions.
            </div>
        `;
    }
}



async function updateSuggestionStatus(
    suggestionId,
    newStatus
) {

    try {

        const response =
            await fetch(
                `${API_URL}/suggestions/${suggestionId}/status`,
                {
                    method:
                        "PUT",

                    headers:
                        getAuthHeaders(),

                    body:
                        JSON.stringify({
                            status:
                                newStatus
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

            alert(
                getErrorMessage(
                    data,
                    "Could not update suggestion."
                )
            );

            return;
        }


        if (
            data.status ===
            "success"
        ) {

            loadSuggestions();


        } else {

            alert(
                getErrorMessage(
                    data,
                    "Could not update suggestion."
                )
            );
        }


    } catch (error) {

        console.error(
            "STATUS UPDATE ERROR:",
            error
        );


        alert(
            "Could not update suggestion."
        );
    }
}



async function convertSuggestion(
    suggestionId
) {

    try {

        const response =
            await fetch(
                `${API_URL}/suggestions/${suggestionId}`,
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

            alert(
                getErrorMessage(
                    data,
                    "Could not load suggestion."
                )
            );

            return;
        }


        if (
            data.status !==
            "success"
        ) {

            alert(
                getErrorMessage(
                    data,
                    "Could not load suggestion."
                )
            );

            return;
        }


        const suggestion =
            data.suggestion;


        if (
            suggestion.status !==
            "accepted"
        ) {

            alert(
                "Only accepted suggestions can be converted to proposals."
            );

            loadSuggestions();

            return;
        }



        localStorage.setItem(
            "suggestionToConvert",
            JSON.stringify({
                id:
                    suggestion.id,

                title:
                    suggestion.title,

                message:
                    suggestion.message
            })
        );


        window.location.href =
            "proposal.html?fromSuggestion=1";


    } catch (error) {

        console.error(
            "CONVERT SUGGESTION ERROR:",
            error
        );


        alert(
            "Could not convert suggestion."
        );
    }
}



function getSuggestionStatusColor(
    status
) {

    if (
        status === "pending"
    ) {
        return "warning";
    }


    if (
        status === "accepted"
    ) {
        return "success";
    }


    if (
        status === "rejected"
    ) {
        return "danger";
    }


    if (
        status === "converted"
    ) {
        return "primary";
    }


    return "secondary";
}



function formatSuggestionStatus(
    status
) {

    if (
        status === "pending"
    ) {
        return "Pending";
    }


    if (
        status === "accepted"
    ) {
        return "Accepted";
    }


    if (
        status === "rejected"
    ) {
        return "Rejected";
    }


    if (
        status === "converted"
    ) {
        return "Converted";
    }


    return status;
}




loadSuggestions();



setInterval(
    () => {

        loadSuggestions();

    },
    5000
);